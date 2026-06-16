import os
import re
import json
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "feed_cache.json"
CACHE_EXPIRY = 3600  # 1 hour in seconds

def fetch_and_parse_feed():
    """Fetches the XML feed from Google Cloud and parses it into structured JSON."""
    print("Fetching live feed from BigQuery Release Notes...")
    req = urllib.request.Request(
        FEED_URL,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'}
    )
    
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    root = ET.fromstring(xml_data)
    
    feed_title = root.find('atom:title', ns).text or "BigQuery - Release Notes"
    feed_updated = root.find('atom:updated', ns).text or ""
    
    entries = []
    category_counts = {
        "Feature": 0,
        "Issue": 0,
        "Change": 0,
        "Announcement": 0,
        "Breaking": 0,
        "Update": 0  # Fallback type
    }
    
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns).text or ""
        updated = entry.find('atom:updated', ns).text or ""
        id_val = entry.find('atom:id', ns).text or ""
        
        link_el = entry.find('atom:link[@rel="alternate"]', ns)
        if link_el is None:
            link_el = entry.find('atom:link', ns)
        href = link_el.attrib.get('href') if link_el is not None else ''
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        # Segment html_content by <h3> to extract individual items
        items = []
        h3_pattern = re.compile(r'<h3>(.*?)</h3>', re.IGNORECASE)
        matches = list(h3_pattern.finditer(content_html))
        
        if not matches:
            # Fallback if no h3 markers found in the content
            plain_text = re.sub(r'<[^<]+?>', '', content_html).strip()
            plain_text = re.sub(r'\s+', ' ', plain_text)
            item_id = f"{id_val.split('#')[-1] if '#' in id_val else 'entry'}_item_0"
            items.append({
                "id": item_id,
                "type": "Update",
                "body_html": content_html,
                "body_text": plain_text
            })
            category_counts["Update"] += 1
        else:
            for i, match in enumerate(matches):
                item_type = match.group(1).strip()
                # Clean up item type (sometimes they have subheadings or trailing info)
                if "Feature" in item_type:
                    normalized_type = "Feature"
                elif "Issue" in item_type:
                    normalized_type = "Issue"
                elif "Breaking" in item_type:
                    normalized_type = "Breaking"
                elif "Announcement" in item_type:
                    normalized_type = "Announcement"
                elif "Change" in item_type:
                    normalized_type = "Change"
                else:
                    normalized_type = "Update"
                
                start_pos = match.end()
                end_pos = matches[i+1].start() if i + 1 < len(matches) else len(content_html)
                item_body = content_html[start_pos:end_pos].strip()
                
                # Extract text for Search/Tweets
                plain_text = re.sub(r'<[^<]+?>', '', item_body).strip()
                plain_text = re.sub(r'\s+', ' ', plain_text)
                
                anchor_id = id_val.split('#')[-1] if '#' in id_val else 'entry'
                item_id = f"{anchor_id}_item_{i}"
                
                items.append({
                    "id": item_id,
                    "type": normalized_type,
                    "body_html": item_body,
                    "body_text": plain_text
                })
                
                if normalized_type in category_counts:
                    category_counts[normalized_type] += 1
                else:
                    category_counts["Update"] += 1
                    
        entries.append({
            "date": title,
            "id": id_val,
            "updated": updated,
            "link": href,
            "items": items
        })
        
    result = {
        "title": feed_title,
        "updated": feed_updated,
        "fetched_at": time.time(),
        "entries": entries,
        "stats": {
            "total_entries": len(entries),
            "total_items": sum(category_counts.values()),
            "categories": category_counts
        }
    }
    
    # Save cache
    with open(CACHE_FILE, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2)
        
    return result

def get_release_notes(force_refresh=False):
    """Loads release notes from cache or fetches them if expired/forced."""
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
            
            # Check if cache is still valid
            cached_time = data.get("fetched_at", 0)
            if time.time() - cached_time < CACHE_EXPIRY:
                print("Returning cached release notes...")
                data["from_cache"] = True
                return data
        except Exception as e:
            print(f"Error reading cache: {e}. Will fetch fresh data.")
            
    # Fetch fresh data
    try:
        data = fetch_and_parse_feed()
        data["from_cache"] = False
        return data
    except Exception as e:
        # If fetch fails but cache exists, return cached data even if expired
        if os.path.exists(CACHE_FILE):
            print(f"Fetch failed ({e}). Returning stale cache as fallback.")
            with open(CACHE_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
            data["from_cache"] = True
            data["warning"] = "Could not fetch live updates; displaying cached data."
            return data
        else:
            raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data = get_release_notes(force_refresh)
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
