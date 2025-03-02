# Squib Documentation System

This README provides a comprehensive guide on how to create, edit, and maintain documentation for the Squib platform.

## Table of Contents

1. [Documentation Structure](#documentation-structure)
2. [Creating New Documentation](#creating-new-documentation)
3. [Markdown Syntax](#markdown-syntax)
4. [Custom Components and Features](#custom-components-and-features)
5. [Sidebar Navigation](#sidebar-navigation)
6. [Troubleshooting](#troubleshooting)
7. [Updating Hard-Coded Values](#updating-hard-coded-values)

## Documentation Structure

The documentation is organized as follows:

- **Root Documentation Files**: Located in `Frontend/src/content/docs/`
- **Subpage Documentation Files**: Located in subdirectories of `Frontend/src/content/docs/`
- **Categories**: Documentation is organized by categories defined in frontmatter

## Creating New Documentation

### Creating a Main Page

1. Create a new Markdown file in `Frontend/src/content/docs/` (e.g., `feature-name.md`)
2. Add the required frontmatter at the top of the file:

```markdown
---
title: Feature Name
category: Core Features
icon: feature-icon
---
```

3. Write your content using Markdown syntax

### Creating a Subpage

1. Create a subdirectory in `Frontend/src/content/docs/` if it doesn't exist (e.g., `feature-name/`)
2. Add a new Markdown file in the subdirectory (e.g., `subfeature.md`)
3. Add the required frontmatter at the top of the file:

```markdown
---
title: Subfeature Name
category: Core Features
icon: subfeature-icon
---
```

## Markdown Syntax

### Basic Syntax

The documentation system supports standard Markdown syntax:

- **Headers**: Use `#` for h1, `##` for h2, `###` for h3
- **Bold**: Use `**text**` for bold text
- **Italic**: Use `*text*` for italic text
- **Lists**: Use `-` or `*` for unordered lists, and `1.`, `2.`, etc. for ordered lists
- **Links**: Use `[text](url)` for links
- **Images**: Use `![alt text](image-url)` for images

### Section Separators

Use `---` on its own line to create a horizontal rule that separates sections:

```markdown
## Section 1

Content for section 1

---

## Section 2

Content for section 2
```

### Headers and Navigation

Headers (h1, h2, h3) are automatically extracted and used for the sidebar navigation. Make sure to use descriptive headers that clearly indicate the content of each section.

**Important**: The system generates slugs for headers by:

1. Converting to lowercase
2. Removing special characters (except spaces and hyphens)
3. Replacing spaces with hyphens
4. Removing duplicate hyphens

For example, "Why Use Templates?" becomes "why-use-templates".

## Custom Components and Features

### Pricing Section

To add a pricing section, include the following marker in your Markdown:

```markdown
<!-- PRICING_SECTION -->
```

Then define your pricing cards using the pricing-cards code block:

````
```pricing-cards
[
  {
    "title": "Basic",
    "price": "$9.99",
    "features": ["Feature 1", "Feature 2"]
  },
  {
    "title": "Pro",
    "price": "$19.99",
    "features": ["Feature 1", "Feature 2", "Feature 3"]
  }
]
````

````

### FAQ Section

To add an FAQ section, use the following format:

```markdown
## Frequently Asked Questions

**Question 1?**
Answer to question 1.

**Question 2?**
Answer to question 2.
````

## Sidebar Navigation

The sidebar navigation is automatically generated based on:

1. Categories defined in frontmatter
2. Headers (h1, h2, h3) in the content

### Category Order

Categories are displayed in the following order:

1. Getting Started
2. Core Features
3. Support

Any other categories will be displayed alphabetically after these.

### Feature Order in Core Features

Features in the "Core Features" category are displayed in a specific order defined in `Frontend/src/lib/utils/markdown-parser.ts`. To change this order, update the `featureOrder` array:

```typescript
const featureOrder = [
  "Analytics Dashboard",
  "Competitor Intelligence",
  "Lead Generation",
  "Mirror Competitors",
  "Post Approval",
  "AI Agents",
  "Templates",
  // Add new features here
]
```

## Troubleshooting

### Sidebar Navigation Issues

If clicking on a sidebar link doesn't scroll to the correct section:

1. Check that your header text in the Markdown file exactly matches what's displayed in the sidebar
2. Ensure there are no duplicate headers with the same text
3. Check the browser console for any errors related to scrolling
4. Verify that the header has a proper ID attribute in the rendered HTML

### Header ID Generation

The system automatically generates IDs for headers based on their text content. If you're having issues with navigation:

1. Inspect the rendered HTML to see what ID was generated for your header
2. Make sure the slug generation is consistent between the markdown parser and the sidebar component
3. For headers with special characters, check that the slug is being generated correctly

## Updating Hard-Coded Values

### Category Names

Category names are defined in the frontmatter of each Markdown file. To add a new category:

1. Add the new category name to the `categoryOrder` array in `Frontend/src/lib/utils/markdown-parser.ts`:

```typescript
const categoryOrder = [
  "Getting Started",
  "Core Features",
  "Support",
  "Your New Category",
]
```

### Icons

Icons are specified in the frontmatter of each Markdown file. The available icons are defined in the icon system. To add a new icon:

1. Add the icon to your icon system
2. Reference the icon name in the frontmatter of your Markdown file

### Page Order

The order of pages within a category is controlled by the `position` property in the `pages` constant in `Frontend/src/lib/constants/docs/pages.ts`. To change the order:

1. Update the `position` value for the relevant pages

## Best Practices

1. **Use Consistent Headers**: Maintain a consistent header hierarchy (h1 > h2 > h3)
2. **Keep Headers Unique**: Avoid duplicate headers with the same text
3. **Use Descriptive Slugs**: If you need to override the auto-generated slug, make it descriptive
4. **Test Navigation**: Always test that sidebar navigation works correctly after adding new content
5. **Optimize Images**: Compress images before adding them to documentation
6. **Preview Changes**: Always preview your documentation changes before publishing

---

For any questions or issues with the documentation system, please contact the development team.
