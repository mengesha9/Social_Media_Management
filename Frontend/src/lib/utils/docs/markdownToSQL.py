import re
import json
from typing import List, Dict, Any
import os

def format_json_content(content: Dict) -> str:
    """Format dictionary as proper JSON string for Postgres"""
    # Convert to JSON string with double quotes
    json_str = json.dumps(content)
    # Escape single quotes for SQL string literal
    json_str = json_str.replace("'", "''")
    return json_str

def test_json_content():
    """Test JSON content formatting"""
    test_cases = [
        (
            {"text": "Hello", "format": "markdown"},
            {"text": "Hello", "format": "markdown"}
        ),
        (
            {"text": "Don't", "format": "markdown", "slug": "don't-do-this"},
            {"text": "Don't", "format": "markdown", "slug": "don't-do-this"}
        ),
        (
            {"text": "Test's \"quoted\" text", "format": "markdown"},
            {"text": "Test's \"quoted\" text", "format": "markdown"}
        )
    ]
    
    for input_dict, expected in test_cases:
        result = format_json_content(input_dict)
        # Verify the escaped string can be parsed back to the original dict
        parsed_result = json.loads(result.replace("''", "'"))
        assert parsed_result == expected, \
            f"Expected {expected}, got {parsed_result}"
        # Verify single quotes are properly escaped for SQL
        assert "''" in result if "'" in json.dumps(input_dict) else True, \
            f"Single quotes not properly escaped in: {result}"

def parse_markdown_file(file_path: str) -> Dict[str, Any]:
    with open(file_path, 'r', encoding='utf-8') as file:
        content = file.read()

    sections = []
    current_block = None
    section_position = 1
    content_position = 1
    current_list = None
    in_faq_section = False
    current_faq_question = None

    for line in content.split('\n'):
        # Handle headers
        header_match = re.match(r'^(#{1,6})\s+(.+)$', line)
        if header_match:
            # If we were building a list, add it to the current block
            if current_list:
                current_block["content"][0]["sectionContent"].append(current_list)
                current_list = None
                content_position += 1

            level = len(header_match.group(1))
            text = header_match.group(2)
            
            # Check if we're entering FAQs section
            if text.strip() == "FAQs":
                in_faq_section = True
            
            # Create new block section
            current_block = {
                "type": "block",
                "position": section_position,
                "content": [{
                    "type": "heading" if level == 1 else "content",
                    "sectionContent": [{
                        "type": "faq" if in_faq_section and level > 2 else "text",
                        "contentType": f"header-{min(level, 4)}",
                        "content": {
                            "text": text,
                            "format": "markdown",
                            "slug": text.lower().replace(' ', '-')
                        },
                        "position": content_position
                    }]
                }]
            }
            section_position += 1
            content_position += 1
            sections.append(current_block)
            continue

        # Handle lists (both ordered and unordered)
        list_match = re.match(r'^(\d+\.|[-*])\s+(.+)$', line.strip())
        if list_match:
            list_marker, text = list_match.groups()
            is_ordered = list_marker != '-' and list_marker != '*'

            if not current_list:
                current_list = {
                    "type": "list",
                    "contentType": "list",
                    "content": {
                        "ordered": is_ordered,
                        "items": []
                    },
                    "position": content_position
                }

            current_list["content"]["items"].append({
                "content": text.strip()
            })
            continue

        # If we hit a non-list line and we were building a list, add it
        if current_list and line.strip() and not line.strip().startswith(('-', '*', '1.')):
            if not current_block:
                current_block = {
                    "type": "block",
                    "position": section_position,
                    "content": [{
                        "type": "content",
                        "sectionContent": []
                    }]
                }
                section_position += 1
                sections.append(current_block)

            current_block["content"][0]["sectionContent"].append(current_list)
            current_list = None
            content_position += 1

        # Handle blockquotes
        if line.startswith('>'):
            text = line[1:].strip()
            current_block = {
                "type": "block",
                "position": section_position,
                "content": [{
                    "type": "positive-message",
                    "sectionContent": [{
                        "type": "text",
                        "contentType": "paragraph",
                        "content": {
                            "text": text,
                            "format": "markdown"
                        },
                        "position": content_position
                    }]
                }]
            }
            section_position += 1
            content_position += 1
            sections.append(current_block)
            continue

        # Handle FAQ questions
        if line.startswith('??'):
            question = line.replace('??', '').strip()
            current_faq_question = {
                "type": "FAQ",
                "contentType": "FAQ",
                "content": {
                    "question": question,
                    "answer": ""
                },
                "position": content_position
            }
            content_position += 1
            if not current_block:
                current_block = {
                    "type": "block",
                    "position": section_position,
                    "content": [{
                        "type": "content",
                        "sectionContent": []
                    }]
                }
                section_position += 1
                sections.append(current_block)
            continue

        # Handle FAQ answers (non-empty lines after a question)
        if current_faq_question and line.strip() and not line.startswith(('##', '#', '??')):
            current_faq_question["content"]["answer"] = line.strip()
            current_block["content"][0]["sectionContent"].append(current_faq_question)
            current_faq_question = None
            continue

        # Handle paragraphs
        if line.strip() and not line.startswith(('#', '>', '-', '1.')):
            if not current_block:
                current_block = {
                    "type": "block",
                    "position": section_position,
                    "content": [{
                        "type": "content",
                        "sectionContent": []
                    }]
                }
                section_position += 1
                sections.append(current_block)

            current_block["content"][0]["sectionContent"].append({
                "type": "text",
                "contentType": "paragraph",
                "content": {
                    "text": line.strip(),
                    "format": "markdown"
                },
                "position": content_position
            })
            content_position += 1

    # Add any remaining list at the end
    if current_list:
        if not current_block:
            current_block = {
                "type": "block",
                "position": section_position,
                "content": [{
                    "type": "content",
                    "sectionContent": []
                }]
            }
            section_position += 1
            sections.append(current_block)
        current_block["content"][0]["sectionContent"].append(current_list)

    return {"sections": sections}

def flatten_sections(sections: List[Dict]) -> List[Dict]:
    """Flatten the section hierarchy into a linear list while maintaining order"""
    flattened = []
    
    def flatten(section):
        # Remove level and children after processing
        section_copy = section.copy()
        section_copy.pop("level", None)
        children = section_copy.pop("children", [])
        flattened.append(section_copy)
        
        for child in children:
            flatten(child)
    
    for section in sections:
        flatten(section)
    
    return flattened

def generate_sql(page_slug: str, markdown_data: Dict[str, Any]) -> str:
    sql_parts = []
    
    sql_parts.append(f"""
-- Get page ID
DO $$ 
DECLARE
    target_page_id bigint;
    section_id bigint;
    block_section_id bigint;
BEGIN
    SELECT id INTO target_page_id FROM pages WHERE slug = '{page_slug}';
    DELETE FROM sections WHERE page_id = target_page_id;
    """)

    for section_index, section in enumerate(markdown_data["sections"], 1):
        sql_parts.append(f"""
    -- Create block section {section_index}
    INSERT INTO sections (page_id, type, position)
    VALUES (target_page_id, 'block', {section_index})
    RETURNING id INTO block_section_id;
    """)

        for content_section in section["content"]:
            sql_parts.append(f"""
    -- Create {content_section['type']} section
    INSERT INTO sections (page_id, parent_section_id, type, position)
    VALUES (target_page_id, block_section_id, '{content_section['type']}', 1)
    RETURNING id INTO section_id;
    """)

            for content_block in content_section["sectionContent"]:
                json_content = format_json_content(content_block["content"])
                sql_parts.append(f"""
    -- Insert content block
    INSERT INTO content_blocks (section_id, type, content_type, content, position)
    VALUES (
        section_id,
        '{content_block['type']}'::content_block_type,
        '{content_block['contentType']}'::content_type,
        '{json_content}'::jsonb,
        {content_block['position']}
    );
    """)

    sql_parts.append("END $$;")
    return "\n".join(sql_parts)

def test_sql_generation():
    """Test SQL generation with sample data"""
    test_data = {
        "sections": [{
            "type": "block",
            "position": 1,
            "content": [{
                "type": "heading",
                "sectionContent": [{
                    "type": "text",
                    "contentType": "header-1",
                    "content": {
                        "text": "Test Title",
                        "format": "markdown",
                        "slug": "test-title"
                    },
                    "position": 1
                }]
            }]
        }]
    }
    
    sql = generate_sql("test-page", test_data)
    
    # Verify SQL contains proper JSON syntax
    assert '"text": "Test Title"' in sql, "JSON not properly formatted"
    assert "::jsonb" in sql, "JSONB cast missing"
    assert "DO $$" in sql, "SQL block not properly formatted"

def test_markdown_parsing():
    """Test markdown parsing with sample content"""
    test_content = """# Test Title

## Section 1

Some paragraph text.

> Important note here

### Subsection

1. List item 1
2. List item 2
"""
    
    with open("test.md", "w") as f:
        f.write(test_content)
    
    result = parse_markdown_file("test.md")
    os.remove("test.md")
    
    # Verify structure
    assert "sections" in result, "Missing sections key"
    assert len(result["sections"]) > 0, "No sections parsed"
    
    first_section = result["sections"][0]
    assert "type" in first_section, "Missing section type"
    assert "position" in first_section, "Missing section position"
    assert "content" in first_section, "Missing section content"
    
    first_content = first_section["content"][0]
    assert "type" in first_content, "Missing content type"
    assert "sectionContent" in first_content, "Missing sectionContent"
    
    first_block = first_content["sectionContent"][0]
    assert "type" in first_block, "Missing block type"
    assert "contentType" in first_block, "Missing contentType"
    assert "content" in first_block, "Missing content"
    assert "position" in first_block, "Missing position"

def main():
    # Run tests first
    print("Running tests...")
    test_json_content()
    test_markdown_parsing()
    test_sql_generation()
    print("Tests passed!")

    # Parse plans_and_pricing.md
    markdown_data = parse_markdown_file('docs_pages/plans_and_pricing.md')
    
    # Generate SQL
    sql = generate_sql('plans-and-pricing', markdown_data)
    
    # Write SQL to file
    output_path = 'docs/generated_plans_and_pricing.sql'
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(sql)
    
    print(f"SQL script generated at: {output_path}")

if __name__ == "__main__":
    main()