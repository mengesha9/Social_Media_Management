#!/usr/bin/env python3
"""
Markdown to HTML Converter
Converts markdown files to HTML with proper formatting
"""

import re
import os
import glob

def markdown_to_html(markdown_text):
    """Convert markdown to HTML with proper formatting."""
    
    lines = markdown_text.strip().split('\n')
    html_lines = []
    in_list = False
    in_code_block = False
    
    i = 0
    while i < len(lines):
        line = lines[i]
        
        # Handle code blocks
        if line.strip().startswith('```'):
            if in_list:
                html_lines.append('</ul>')
                in_list = False
            if in_code_block:
                html_lines.append('</code></pre>')
                in_code_block = False
            else:
                html_lines.append('<pre><code>')
                in_code_block = True
            i += 1
            continue
            
        if in_code_block:
            html_lines.append(line)
            i += 1
            continue
        
        # Skip empty lines but preserve spacing
        if not line.strip():
            if in_list:
                html_lines.append('</ul>')
                in_list = False
            i += 1
            continue
        
        # Handle headings
        if line.startswith('## '):
            if in_list:
                html_lines.append('</ul>')
                in_list = False
            heading = line[3:].strip()
            # Remove any markdown formatting like **bold**
            heading = re.sub(r'\*\*(.*?)\*\*', r'\1', heading)
            html_lines.append(f'<h2>{heading}</h2>')
            i += 1
            continue
        
        # Handle h1 with **text** pattern
        if line.startswith('**') and line.endswith('**') and line.count('**') == 2:
            if in_list:
                html_lines.append('</ul>')
                in_list = False
            heading = line[2:-2]
            html_lines.append(f'<h1>{heading}</h1>')
            i += 1
            continue
            
        # Handle bold lines that should be h3
        if line.startswith('**') and line.endswith('**') and ':' in line:
            if in_list:
                html_lines.append('</ul>')
                in_list = False
            heading = line[2:-2]
            html_lines.append(f'<h3>{heading}</h3>')
            i += 1
            continue
            
        # Handle list items
        if line.strip().startswith('* '):
            if not in_list:
                html_lines.append('<ul>')
                in_list = True
            # Extract content and handle inline markdown
            content = line.strip()[2:].strip()
            content = process_inline_markdown(content)
            html_lines.append(f'<li>{content}</li>')
            i += 1
            continue
        
        # Handle FAQ questions (bold text followed by newline)
        if line.startswith('**Q:') and line.endswith('**'):
            if in_list:
                html_lines.append('</ul>')
                in_list = False
            question = line[2:-2]
            html_lines.append(f'<h3>{question}</h3>')
            i += 1
            continue
            
        # Regular paragraph
        if in_list:
            html_lines.append('</ul>')
            in_list = False
            
        # Process inline markdown in paragraphs
        content = process_inline_markdown(line)
        
        # Handle answer format
        if content.startswith('A:'):
            html_lines.append(f'<p>{content}</p>')
        else:
            html_lines.append(f'<p>{content}</p>')
        
        i += 1
    
    # Close any remaining open list
    if in_list:
        html_lines.append('</ul>')
    
    return '\n'.join(html_lines)

def process_inline_markdown(text):
    """Process inline markdown formatting."""
    # Bold text
    text = re.sub(r'\*\*(.*?)\*\*', r'<strong>\1</strong>', text)
    # Italic text
    text = re.sub(r'\*(.*?)\*', r'<em>\1</em>', text)
    # Inline code
    text = re.sub(r'`(.*?)`', r'<code>\1</code>', text)
    # Links
    text = re.sub(r'\[([^\]]+)\]\(([^\)]+)\)', r'<a href="\2">\1</a>', text)
    return text

def create_html_document(content, title):
    """Wrap content in HTML document structure."""
    html = f'''<!DOCTYPE html>
<html lang="en">
<body>
{content}
</body>
</html>'''
    return html

def main():
    # Get the directory of this script
    script_dir = os.path.dirname(os.path.abspath(__file__))
    
    # Find all markdown files in the directory
    markdown_files = glob.glob(os.path.join(script_dir, "*.md"))
    
    if not markdown_files:
        print("❌ No markdown files found in the directory.")
        print(f"📁 Directory: {script_dir}")
        return
    
    print(f"🔍 Found {len(markdown_files)} markdown file(s) to convert:")
    
    for md_file in markdown_files:
        print(f"\n📄 Processing: {os.path.basename(md_file)}")
        
        try:
            with open(md_file, 'r', encoding='utf-8') as f:
                markdown_text = f.read()
        except Exception as e:
            print(f"   ❌ Error reading file: {e}")
            continue
        
        # Extract title from filename
        title = os.path.splitext(os.path.basename(md_file))[0]
        
        # Convert markdown to HTML
        html_content = markdown_to_html(markdown_text)
        html_document = create_html_document(html_content, title)
        
        # Save to output file
        output_file = os.path.splitext(md_file)[0] + ".html"
        try:
            with open(output_file, 'w', encoding='utf-8') as f:
                f.write(html_document)
            print(f"   ✅ Converted to: {os.path.basename(output_file)}")
        except Exception as e:
            print(f"   ❌ Error writing file: {e}")
    
    print(f"\n🎉 Conversion complete!")
    print(f"You can open the HTML files in your browser to view the formatted content.")

if __name__ == "__main__":
    main()