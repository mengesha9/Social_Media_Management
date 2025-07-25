# Knip Usage Guide

Knip has been configured for the Squib frontend to help identify and remove unused files, dependencies, and exports.

## Available Commands

```bash
# Run complete analysis (all checks)
pnpm knip

# Check only unused files
pnpm knip:files

# Check only unused dependencies
pnpm knip:deps

# Check only unused exports
pnpm knip:exports
```

## Current Analysis Results

### Unused Files (116 total)
The analysis identified 116 unused files that can potentially be removed. Key categories include:

**Landing Page Components (Legacy)**
- `features/NEW_landing/` - Newer landing page components that might be unused
- `features/landing/ui/` - Various UI components for landing pages
- `features/agent-onboarding/` - Onboarding components that may be legacy

**UI Components**
- `components/ui/avatar.tsx`, `chart.tsx`, `command.tsx`, `resizable.tsx`, `sheet.tsx`
- `components/interface/logo/logo-svg.tsx`, `logo.tsx`

**Utility Files**
- `envConfig.ts`
- Various mutation files in `mutations/`
- Schema files in `schemas/`

### Unused Dependencies (18 main + 3 dev)
**Main Dependencies to Review:**
- `@radix-ui/react-avatar` - UI component not used
- `@squib/db`, `@squib/encryption` - Workspace packages not directly imported
- `canvas-confetti`, `three`, `ogl` - Animation/graphics libraries
- `next-themes`, `nprogress` - UI enhancement libraries
- `react-player`, `react-resizable-panels` - Media/layout components
- `typewriter-effect` - Animation library
- `uuid`, `resend` - Utility libraries

## Recommended Actions

### 1. Start with Unused Files
Begin by reviewing unused files, as removing them will also reduce dependency issues:

```bash
pnpm knip:files
```

**Safe to Remove (after verification):**
- Legacy landing page components in `features/NEW_landing/` if confirmed unused
- Unused UI components in `components/ui/`
- Unused utility files and schemas

### 2. Review Dependencies
After cleaning files, check dependencies again:

```bash
pnpm knip:deps
```

**Dependencies to Investigate:**
- Workspace packages (`@squib/db`, `@squib/encryption`) may be used indirectly
- Animation libraries might be used in specific components
- UI libraries may be imported dynamically

### 3. Check for Dynamic Imports
Some "unused" files might be:
- Dynamically imported using `dynamic()` or `import()`
- Used in configuration files
- Required for specific build processes

## Configuration Notes

The current `knip.json` configuration:
- Ignores development tools and build dependencies
- Focuses on Next.js app directory structure
- Excludes test files and build outputs
- Configured for Next.js 15 with app router

## Best Practices

1. **Always verify before deleting** - Check if files are used via dynamic imports
2. **Test after cleanup** - Run `pnpm build` and `pnpm dev` after removing files
3. **Commit incrementally** - Remove files in small batches and test
4. **Check for indirect usage** - Some files might be used by external services or APIs

## Updating Configuration

Edit `knip.json` to:
- Add patterns to `ignore` for files you want to keep
- Add packages to `ignoreDependencies` for known false positives
- Adjust `entry` patterns if using non-standard file structures