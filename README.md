# BigQuery Release Notes Explorer

A beautiful, high-performance web application built with **Python Flask** and **Vanilla HTML5, CSS3, and JavaScript** that fetches, segments, and displays the latest Google Cloud BigQuery release notes. It features a complete dashboard view, search functionality, view toggling, and an interactive **X (Twitter) Tweet Composer** to craft, preview, and post specific updates.

## Features

- **Automatic RSS Atom Feed Fetching**: Fetches live release notes directly from Google Cloud.
- **Smart Item Segmentation**: Automatically parses HTML release entries and separates multiple daily updates into individual, category-tagged items (e.g., Features, Issues, Changes, Announcements, Breaking).
- **Dual View Layouts**: Toggle between a chronological **Timeline View** and a modern **Grid View** layout.
- **Interactive Tweet Composer**: Select any specific release note to open the composer. Features include:
  - **Dynamic X/Twitter character limits**: Correctly accounts for X's link-shortening policy (counting links as exactly 23 characters).
  - **Preset sharing templates**: Choose between Bulletin, Exciting, Professional, or Minimal styling.
  - **Clickable hashtags**: Easily append relevant hashtags like `#BigQuery` or `#GenerativeAI` to your post.
  - **Copy to Clipboard & Web Intent**: Directly copy the text or launch X's web intent page pre-filled with the message.
- **Dashboard Counters**: Keep track of the count of each type of update.
- **Real-time Keyword Search**: Fast, responsive filtering of updates with instant keyboard shortcut (press `/` to search, `Esc` to clear).
- **Intelligent Caching**: Saves feed data locally as a JSON cache for speed, while providing a spinning **Sync Notes** button to force live re-fetching.

## Getting Started

### 1. Install Dependencies
Make sure you have Flask installed:
```bash
pip install flask
```

### 2. Run the Application
Navigate to the project folder and run `app.py`:
```bash
cd bq-releases-notes
python app.py
```

### 3. Open in Browser
Open your browser and visit:
```
http://127.0.0.1:5000/
```

## Directory Structure
- [bq-releases-notes/app.py](file:///C:/Users/anjan/Desktop/pypypypy/antigravity/bq-releases-notes/app.py): Python Flask backend that handles feed fetching, parsing, JSON caching, and dashboard counting.
- [bq-releases-notes/templates/index.html](file:///C:/Users/anjan/Desktop/pypypypy/antigravity/bq-releases-notes/templates/index.html): Semantic HTML structure for the dashboard sidebar, timeline feed, and social composer.
- [bq-releases-notes/static/css/styles.css](file:///C:/Users/anjan/Desktop/pypypypy/antigravity/bq-releases-notes/static/css/styles.css): Custom stylesheet incorporating space dark themes, glassmorphism, responsive styles, scrollbars, and keyframe skeleton pulses.
- [bq-releases-notes/static/js/app.js](file:///C:/Users/anjan/Desktop/pypypypy/antigravity/bq-releases-notes/static/js/app.js): Core application logic handling search hotkeys, dynamic template compilation, character counting, clipboard copies, and overlay behaviors.
