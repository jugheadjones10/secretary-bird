# Development Guidelines

## UI Component Library: Reshaped

This project uses **[Reshaped](https://reshaped.so/)** as its primary UI component library.

### Important Rule: Always Use Reshaped Components First

**Before implementing any UI component or pattern, always check if Reshaped provides it.**

Common components available in Reshaped:
- **Layout**: `View`, `Container`, `Hidden`, `Stack`, `Inline`
- **Buttons**: `Button`, `ActionBar`, `MenuItem`
- **Form Controls**: `TextField`, `Select`, `Switch`, `Checkbox`, `Radio`, `FormControl`
- **Display**: `Card`, `Text`, `Badge`, `Avatar`, `Image`, `Icon`
- **Overlays**: `Modal`, `Overlay`, `Tooltip`, `Dropdown`, `Flyout`
- **Feedback**: `ProgressCircle`, `ProgressBar`, `Skeleton`, `Toast`
- **Navigation**: `Tabs`, `Breadcrumbs`, `Pagination`

### How to Check Available Components

1. **Official Documentation**: [https://reshaped.so/](https://reshaped.so/)
2. **Type Definitions**: Check `/node_modules/reshaped/dist/index.d.ts` for all exported components
3. **Example Usage**: Search the codebase for existing imports: `grep "from 'reshaped'" -r src/`

### Example: Using Reshaped Tooltip

❌ **DON'T** - Build custom tooltips with CSS:
```tsx
<div className="relative group">
  <button>Hover me</button>
  <div className="absolute hidden group-hover:block">
    Custom tooltip
  </div>
</div>
```

✅ **DO** - Use Reshaped's Tooltip component:
```tsx
import { Tooltip } from 'reshaped';

<Tooltip text="Tooltip content" position="bottom">
  {(attributes) => (
    <button {...attributes}>Hover me</button>
  )}
</Tooltip>
```

### When to Use Custom Components

Only create custom components when:
1. Reshaped doesn't provide the functionality
2. The component is highly domain-specific (e.g., `FlashcardCard`, `MathJaxPreview`)
3. You need to extend/compose Reshaped components for application-specific needs

### Benefits of Using Reshaped

- **Consistency**: Unified design system across the app
- **Accessibility**: Built-in ARIA attributes and keyboard navigation
- **Responsiveness**: Mobile-friendly by default
- **Maintenance**: Less custom code to maintain
- **Theme Support**: Automatic theme integration

## Code Style

- Use TypeScript for all new code
- Follow existing patterns in the codebase
- Prefer functional components with hooks
- Keep components focused and single-purpose

## Testing

(Add testing guidelines here as they develop)

## Git Workflow

(Add git workflow guidelines here as they develop)
