# Google Drive Markdown Previewer

A Chrome extension that beautifully renders Markdown (.md) files when viewing them in Google Drive.

## Features

- ✨ Beautiful, GitHub-style markdown rendering
- 🎨 Clean, readable typography
- 📱 Responsive design
- 🔄 Automatic detection of markdown files
- ⚡ Fast rendering with marked.js library

## Installation

### Method 1: Load Unpacked Extension (Development)

1. **Clone or download this repository**
   ```bash
   git clone <repository-url>
   cd md-previewer-chrome
   ```

2. **Open Chrome Extensions Page**
   - Navigate to `chrome://extensions/` in your Chrome browser
   - Or go to Chrome menu → More Tools → Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top-right corner

4. **Load the Extension**
   - Click "Load unpacked"
   - Select the `md-previewer-chrome` folder
   - The extension should now appear in your extensions list

### Method 2: Create Extension Package (Future)

For distribution via Chrome Web Store, you would need to:
1. Create a ZIP file of the extension folder
2. Submit to Chrome Web Store for review

## Usage

1. **Open a Markdown file in Google Drive**
   - Navigate to your Google Drive
   - Open any `.md` file
   - The extension will automatically detect and render it

2. **View the Formatted Markdown**
   - The markdown will be automatically converted to beautifully formatted HTML
   - Original Google Drive viewer will be hidden
   - Enjoy reading your markdown files with proper formatting!

## How It Works

- The extension uses a **content script** that runs on Google Drive pages
- It detects when you're viewing a `.md` file
- Extracts the markdown content (either via download API or DOM extraction)
- Renders it using the [marked.js](https://marked.js.org/) library
- Applies beautiful CSS styling for readability

## File Structure

```
md-previewer-chrome/
├── manifest.json          # Extension configuration
├── content.js            # Main content script
├── styles.css            # Styling for rendered markdown
├── lib/
│   └── marked.min.js    # Markdown parser library
├── icons/               # Extension icons (placeholder)
└── README.md            # This file
```

## Permissions

The extension requires:
- `activeTab` - To access the current tab when viewing Google Drive
- `https://drive.google.com/*` - To run on Google Drive pages

## Troubleshooting

### Extension doesn't work

1. **Check if you're viewing a .md file**
   - The extension only activates on markdown files
   - Make sure the file URL contains `/file/d/`

2. **Reload the extension**
   - Go to `chrome://extensions/`
   - Click the reload icon on the extension card

3. **Check browser console**
   - Press F12 to open Developer Tools
   - Look for any error messages

4. **Try refreshing the Google Drive page**
   - Sometimes Google Drive's SPA navigation needs a refresh

### Content not rendering

- The extension tries multiple methods to extract markdown content
- If one method fails, it falls back to others
- Check the browser console for debugging information

## Development

### Making Changes

1. Edit the files in the extension folder
2. Go to `chrome://extensions/`
3. Click the reload icon on the extension card
4. Refresh your Google Drive page to see changes

### Testing

1. Upload a test `.md` file to Google Drive
2. Open it in Google Drive
3. Verify that it renders correctly

## License

MIT License - feel free to use and modify as needed!

## Credits

- Uses [marked.js](https://marked.js.org/) for markdown parsing
- Styling inspired by GitHub's markdown rendering

