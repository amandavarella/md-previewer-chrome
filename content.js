// Google Drive Markdown Previewer Content Script

(function() {
  'use strict';

  let isProcessing = false;
  let lastProcessedFileId = null;

  // Check if we're viewing a markdown file by examining the DOM
  function detectMarkdownFile() {
    // Check page title
    const title = document.title.toLowerCase();
    if (title.includes('.md') || title.includes('markdown')) {
      return true;
    }

    // Check for file viewer modal/dialog
    const viewerSelectors = [
      '[role="dialog"]',
      '[data-viewer-type]',
      '.ndfHFb-c4YZDc-to385-H9j4cf',
      '.a-s-fa-Ha-pa',
      '[aria-label*=".md"]',
      '[aria-label*="markdown"]'
    ];

    for (const selector of viewerSelectors) {
      const element = document.querySelector(selector);
      if (element) {
        const ariaLabel = (element.getAttribute('aria-label') || '').toLowerCase();
        if (ariaLabel.includes('.md') || ariaLabel.includes('markdown')) {
          return true;
        }
      }
    }

    return false;
  }

  // Extract file ID from various sources
  function extractFileId() {
    // Try URL first
    const urlMatch = window.location.href.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (urlMatch) {
      return urlMatch[1];
    }

    // Try to find file ID in the DOM (Google Drive often stores it in data attributes)
    const possibleSelectors = [
      '[data-id]',
      '[data-file-id]',
      '[data-doc-id]',
      'a[href*="/file/d/"]'
    ];

    for (const selector of possibleSelectors) {
      const elements = document.querySelectorAll(selector);
      for (const el of elements) {
        let fileId = el.getAttribute('data-id') || 
                    el.getAttribute('data-file-id') ||
                    el.getAttribute('data-doc-id');
        
        if (!fileId && el.href) {
          const match = el.href.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
          if (match) fileId = match[1];
        }

        if (fileId && fileId.length > 10) {
          return fileId;
        }
      }
    }

    // Try to extract from the viewer iframe or content
    const iframes = document.querySelectorAll('iframe');
    for (const iframe of iframes) {
      if (iframe.src && iframe.src.includes('/file/d/')) {
        const match = iframe.src.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (match) return match[1];
      }
    }

    // Try to find file ID in aria-labels or titles
    const elementsWithAria = document.querySelectorAll('[aria-label], [title]');
    for (const el of elementsWithAria) {
      const label = (el.getAttribute('aria-label') || el.getAttribute('title') || '').toLowerCase();
      if (label.includes('.md')) {
        // Try to find a nearby link or button with file ID
        const parent = el.closest('[data-id], [data-file-id], a[href*="/file/d/"]');
        if (parent) {
          const id = parent.getAttribute('data-id') || 
                    parent.getAttribute('data-file-id') ||
                    (parent.href ? parent.href.match(/\/file\/d\/([a-zA-Z0-9_-]+)/)?.[1] : null);
          if (id) return id;
        }
      }
    }

    return null;
  }

  // Try to get raw markdown content via download link
  async function fetchRawMarkdown(fileId) {
    if (!fileId) {
      fileId = extractFileId();
    }
    
    if (!fileId) {
      console.log('[MD Previewer] No file ID found');
      return null;
    }

    console.log('[MD Previewer] Attempting to fetch file:', fileId);

    try {
      // Try multiple download methods
      const downloadUrls = [
        `https://drive.google.com/uc?export=download&id=${fileId}`,
        `https://drive.google.com/uc?id=${fileId}&export=download`,
        `https://docs.google.com/uc?export=download&id=${fileId}`,
        // Try to get via the file viewer URL pattern
        `https://drive.google.com/file/d/${fileId}/view?usp=drivesdk`
      ];

      for (const downloadUrl of downloadUrls) {
        try {
          console.log('[MD Previewer] Trying:', downloadUrl);
          const response = await fetch(downloadUrl, { 
            method: 'GET',
            credentials: 'include',
            redirect: 'follow',
            mode: 'cors'
          });
          
          if (response.ok || response.status === 200) {
            const text = await response.text();
            // Check if it looks like markdown
            if (text && text.length > 50 && 
                (text.includes('#') || text.includes('**') || text.includes('```') || 
                 text.includes('[') || text.match(/^#{1,6}\s/m))) {
              console.log('[MD Previewer] Successfully fetched markdown via:', downloadUrl);
              return text;
            }
          } else if (response.status === 302 || response.status === 303) {
            // Handle redirects
            const redirectUrl = response.headers.get('Location');
            if (redirectUrl) {
              const redirectResponse = await fetch(redirectUrl, {
                credentials: 'include',
                redirect: 'follow'
              });
              if (redirectResponse.ok) {
                const text = await redirectResponse.text();
                if (text && text.length > 50 && 
                    (text.includes('#') || text.includes('**') || text.includes('```') || 
                     text.includes('[') || text.match(/^#{1,6}\s/m))) {
                  console.log('[MD Previewer] Successfully fetched markdown via redirect');
                  return text;
                }
              }
            }
          }
        } catch (error) {
          console.log('[MD Previewer] Fetch error for', downloadUrl, ':', error.message);
          // Try next URL
          continue;
        }
      }
    } catch (error) {
      console.log('[MD Previewer] Could not fetch raw markdown:', error);
    }
    return null;
  }

  // Extract markdown content from Google Drive viewer DOM
  function extractMarkdownContent() {
    // Google Drive renders markdown in various containers
    // Try multiple selectors to find the content, focusing on modal/dialog viewers
    const selectors = [
      '[role="dialog"] pre',
      '[role="dialog"] code',
      '[role="dialog"] [role="textbox"]',
      '[role="dialog"] .kix-page-content-wrapper',
      '[role="dialog"] .kix-page-content',
      '[data-viewer-type] pre',
      '[data-viewer-type] code',
      '.ndfHFb-c4YZDc-to385-H9j4cf pre',
      '.ndfHFb-c4YZDc-to385-H9j4cf code',
      '.a-s-fa-Ha-pa pre',
      '.a-s-fa-Ha-pa code',
      '[role="textbox"]',
      '.kix-page-content-wrapper',
      '.kix-page-content',
      '[data-is-touch-wrapper="true"]',
      'pre',
      'code'
    ];

    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        const text = element.innerText || element.textContent;
        if (text && text.trim().length > 50) { // Minimum content length
          // Check if it looks like markdown
          if (text.includes('#') || text.includes('**') || text.includes('```') || 
              text.includes('[') || text.includes('*') || text.match(/^#{1,6}\s/m)) {
            console.log('Found markdown content via selector:', selector);
            return text;
          }
        }
      }
    }

    // Fallback: try to find any text content in dialogs/modals that looks like markdown
    const dialogs = document.querySelectorAll('[role="dialog"]');
    for (const dialog of dialogs) {
      const text = dialog.innerText || dialog.textContent;
      if (text && text.length > 50 && 
          (text.includes('#') || text.includes('**') || text.includes('```') || 
           text.includes('[') || text.match(/^#{1,6}\s/m))) {
        console.log('Found markdown content in dialog');
        return text;
      }
    }

    return null;
  }

  // Create a beautiful markdown preview container
  function createPreviewContainer() {
    // Remove any existing preview
    const existing = document.getElementById('md-preview-container');
    if (existing) {
      existing.remove();
    }

    const container = document.createElement('div');
    container.id = 'md-preview-container';
    container.className = 'md-preview-container';
    
    const content = document.createElement('div');
    content.id = 'md-preview-content';
    content.className = 'md-preview-content';
    
    container.appendChild(content);
    
    // Try to insert it into the dialog/modal viewer first
    const dialog = document.querySelector('[role="dialog"]');
    if (dialog) {
      // Find the main content area within the dialog
      const dialogContent = dialog.querySelector('[role="document"]') ||
                           dialog.querySelector('.ndfHFb-c4YZDc') ||
                           dialog.querySelector('.a-s-fa-Ha-pa') ||
                           dialog;
      dialogContent.appendChild(container);
      return content;
    }
    
    // Fallback: try to insert it into the main content area
    const mainContent = document.querySelector('[role="main"]') || 
                       document.querySelector('.ndfHFb-c4YZDc') ||
                       document.querySelector('.a-s-fa-Ha-pa') ||
                       document.body;
    
    if (mainContent) {
      mainContent.appendChild(container);
    } else {
      document.body.appendChild(container);
    }

    return content;
  }

  // Render markdown content
  function renderMarkdown(markdownText) {
    if (!markdownText || !window.marked) {
      console.error('Markdown text or marked library not available');
      return;
    }

    try {
      // Configure marked options
      marked.setOptions({
        breaks: true,
        gfm: true,
        headerIds: true,
        mangle: false
      });

      const html = marked.parse(markdownText);
      return html;
    } catch (error) {
      console.error('Error rendering markdown:', error);
      return null;
    }
  }

  // Wait for Google Drive to load the content
  function waitForContent() {
    return new Promise((resolve) => {
      let attempts = 0;
      const maxAttempts = 20;
      
      const checkInterval = setInterval(() => {
        attempts++;
        const content = extractMarkdownContent();
        
        if (content || attempts >= maxAttempts) {
          clearInterval(checkInterval);
          resolve(content);
        }
      }, 500);
    });
  }

  // Main function to process markdown
  async function processMarkdown() {
    // Prevent duplicate processing
    if (isProcessing) {
      return;
    }

    // Check if we're viewing a markdown file
    if (!detectMarkdownFile()) {
      return;
    }

    const fileId = extractFileId();
    if (fileId === lastProcessedFileId) {
      return; // Already processed this file
    }

    isProcessing = true;
    console.log('Processing markdown file, fileId:', fileId);

    // Wait a bit for Google Drive to load the content
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Try to fetch raw markdown first (more reliable)
    let markdownContent = await fetchRawMarkdown(fileId);
    
    // If that fails, try extracting from DOM
    if (!markdownContent) {
      console.log('Fetch failed, trying DOM extraction...');
      markdownContent = await waitForContent();
    }
    
    if (!markdownContent) {
      console.log('No markdown content found. Make sure you are viewing a .md file.');
      isProcessing = false;
      return;
    }

    console.log('Found markdown content, length:', markdownContent.length);

    const previewContent = createPreviewContainer();
    const renderedHtml = renderMarkdown(markdownContent);
    
    if (renderedHtml) {
      previewContent.innerHTML = renderedHtml;
      lastProcessedFileId = fileId;
      
      // Hide the original Google Drive viewer
      const selectorsToHide = [
        '[role="dialog"] pre',
        '[role="dialog"] code',
        '[role="textbox"]',
        '.kix-page-content-wrapper',
        '.a-s-fa-Ha-pa pre',
        '.a-s-fa-Ha-pa code',
        '.ndfHFb-c4YZDc-to385-H9j4cf pre',
        '.ndfHFb-c4YZDc-to385-H9j4cf code'
      ];
      
      selectorsToHide.forEach(selector => {
        const elements = document.querySelectorAll(selector);
        elements.forEach(el => {
          if (el.offsetHeight > 50) { // Only hide substantial content areas
            el.style.display = 'none';
          }
        });
      });
    }

    isProcessing = false;
  }

  // Watch for DOM changes to detect when files are opened
  const observer = new MutationObserver(() => {
    // Check if a dialog/modal opened or content changed
    const hasDialog = document.querySelector('[role="dialog"]');
    const title = document.title.toLowerCase();
    
    if (hasDialog || title.includes('.md') || title.includes('markdown')) {
      setTimeout(processMarkdown, 500);
    }
  });

  // Start observing
  observer.observe(document.body, { 
    childList: true, 
    subtree: true,
    attributes: true,
    attributeFilter: ['aria-label', 'data-id', 'data-file-id']
  });

  // Also watch for URL changes (for direct file links)
  let lastUrl = location.href;
  setInterval(() => {
    const url = location.href;
    if (url !== lastUrl) {
      lastUrl = url;
      lastProcessedFileId = null; // Reset to allow reprocessing
      setTimeout(processMarkdown, 1000);
    }
  }, 500);

  // Run on initial load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(processMarkdown, 1500);
    });
  } else {
    setTimeout(processMarkdown, 1500);
  }

})();

