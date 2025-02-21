- [x] **Middleware Update**

  - [x] Update the middleware to allow public access for the docs and documentation pages.
  - [x] Check current route protection.
  - [x] Create exceptions for public routes: /docs.

- [x] **Slug Routes Creation**

  - [x] Implement dynamic slug routes for pages and subpages in the router.
  - [x] Create route structure like /docs/[page]/[subpage].
  - [x] Map the routes to return correct content.

- [ ] **Sidebar Implementation**

  - [x] Create a dynamic sidebar to render all document pages and subpages.
  - [x] Build a sidebar component.
  - [x] Map through page and subpage data to render a nested structure.
  - [ ] Ensure responsive design for mobile and desktop views.

- [ ] **Mock Data Update**

  - [x] Create mock data for:
    - [x] Pages
    - [x] Subpages
    - [x] Section Blocks
    - [x] Content Blocks
  - [x] Structure the mock data with clear relationships between pages, subpages, and content.
  - [ ] Include test content with markdown support.

- [x] **Functions for Data Mapping**

  - [x] Create functions that return arrays for sidebar content mapping.
  - [x] Create functions that fetch and return content for document pages and subpages.
  - [x] Ensure functions handle page hierarchy (page → subpage → sections).
  - [x] Create a function that returns the url slugs for next and previous pages.

- [ ] **Content Block and Section Block Components**

  - [x] Build reusable components:
    - [x] Content Blocks
      - [ ] Text
      - [x] Image
      - [ ] Video
      - [x] List
      - [ ] Link
      - [x] Message Boxes
      - [ ] FAQ
      - [ ] Icons
    - [x] Section Blocks
      - [x] Layout and organization of content blocks.
  - [x] Ensure consistent styling and props flexibility.

- [ ] **Markdown Rendering**

  - [ ] Implement markdown rendering with styles relative to markdown syntax.
  - [ ] Support headers, lists, bold, and italics

- [ ] **Card Components with Links**

  - [ ] Add links to card components for navigation.
  - [ ] Redirect users to appropriate pages and subpages.

- [x] **Indexing and Navigation Links**

  - [x] Create indexing links at the bottom of documentation pages.
  - [x] Provide "Next" and "Previous" navigation.

- [ ] **Page Scroll Effect**

  - [ ] Enable aside navigation to scroll to specific sections within a page.
  - [x] Implement smooth scrolling.
  - [ ] Highlight active section in the aside.

- [ ] **Header Index Buttons**

  - [ ] Add buttons next to headers to:
    - [ ] Allow quick copying of section links.
    - [ ] Append hashtags and section names to the URL.
  - [ ] Create a user experience for documentation referencing.
