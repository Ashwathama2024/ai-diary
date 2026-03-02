# Personal Notes & Task Tracker - Design Plan

## Overview
A beautifully crafted personal notes and task tracker app with multi-color themes, custom typography, and separate categorized files for different types of content.

## Screen List

1. **Cover/Home Screen** - Special welcome screen with app branding
2. **Notes List Screen** - Browse all notes organized by categories
3. **Note Editor Screen** - Create and edit notes with rich formatting
4. **Task List Screen** - View and manage tasks by category
5. **Task Editor Screen** - Create and edit tasks with priority levels
6. **Categories Screen** - Manage note/task categories with custom colors
7. **Settings Screen** - App preferences, theme selection, font sizes

## Primary Content and Functionality

### Cover/Home Screen
- **Content**: App logo, tagline, quick action buttons
- **Functionality**: 
  - Navigate to Notes or Tasks
  - View recent items
  - Quick add button for new note/task

### Notes List Screen
- **Content**: 
  - Category tabs (All, Work, Personal, Ideas, etc.)
  - Note cards showing title, preview, date, color indicator
  - Colorful category badges
- **Functionality**:
  - Swipe to delete notes
  - Tap to open note editor
  - Search/filter notes
  - Sort by date or title

### Note Editor Screen
- **Content**:
  - Title input field
  - Rich text editor
  - Category selector with color preview
  - Font style selector (Regular, Bold, Italic, Monospace)
  - Text color picker
  - Background color picker
- **Functionality**:
  - Auto-save to AsyncStorage
  - Format text (bold, italic, underline)
  - Change font family
  - Apply text/background colors
  - Save or discard changes

### Task List Screen
- **Content**:
  - Category tabs
  - Task cards with checkbox
  - Priority indicator (High/Medium/Low)
  - Due date display
  - Colorful category badges
- **Functionality**:
  - Check/uncheck tasks
  - Swipe to delete
  - Tap to edit task
  - Filter by priority or category
  - Mark as complete

### Task Editor Screen
- **Content**:
  - Task title input
  - Description field
  - Category selector
  - Priority selector (High/Medium/Low)
  - Due date picker
  - Color theme selector
- **Functionality**:
  - Auto-save
  - Set reminders (future feature)
  - Attach notes to tasks

### Categories Screen
- **Content**:
  - List of all categories
  - Color preview for each category
  - Edit/delete options
- **Functionality**:
  - Create new category with custom color
  - Edit category name and color
  - Delete category (with confirmation)
  - Reorder categories

### Settings Screen
- **Content**:
  - Theme selector (Light/Dark/Auto)
  - Default font size slider
  - Font family selector
  - Data backup/restore
  - About section
- **Functionality**:
  - Toggle light/dark mode
  - Adjust global font size
  - Export data as JSON
  - Import data from JSON

## Key User Flows

### Create a New Note
1. User taps "+" button on Notes List
2. Note Editor screen opens with empty form
3. User enters title and content
4. User selects category and colors
5. User taps "Save"
6. Note appears in Notes List with category color badge

### Complete a Task
1. User views Task List
2. User taps checkbox on task card
3. Task is marked complete (visual feedback)
4. Task moves to completed section or gets strikethrough
5. User can undo or delete

### Organize Notes by Category
1. User navigates to Categories screen
2. User creates new category (e.g., "Work Projects")
3. User selects a color for the category
4. User returns to Notes List
5. When creating notes, user can assign to this category
6. Notes are filtered and displayed by category tabs

## Color Choices

### Primary Color Palette
- **Primary Accent**: #0a7ea4 (Teal) - Main interactive elements
- **Background**: #ffffff (Light) / #151718 (Dark)
- **Surface**: #f5f5f5 (Light) / #1e2022 (Dark)
- **Text**: #11181C (Light) / #ECEDEE (Dark)
- **Muted**: #687076 (Light) / #9BA1A6 (Dark)

### Category Colors (Multi-Color Theme)
- **Work**: #3B82F6 (Blue)
- **Personal**: #EC4899 (Pink)
- **Ideas**: #F59E0B (Amber)
- **Health**: #10B981 (Emerald)
- **Finance**: #8B5CF6 (Purple)
- **Learning**: #F97316 (Orange)
- **Creative**: #06B6D4 (Cyan)
- **Archive**: #6B7280 (Gray)

### Text Color Options
- **Default**: Foreground color
- **Accent**: Primary color
- **Success**: #22C55E (Green)
- **Warning**: #F59E0B (Amber)
- **Error**: #EF4444 (Red)

## Font Styles

### Font Families
- **Default**: System font (San Francisco on iOS, Roboto on Android)
- **Serif**: Georgia or similar serif font
- **Monospace**: Courier New or similar monospace font
- **Handwriting**: Comic Sans or similar casual font

### Text Formatting
- **Bold**: 700 weight
- **Italic**: Italic style
- **Underline**: Text decoration
- **Strikethrough**: For completed tasks

### Font Sizes
- **Heading**: 24-28px
- **Subheading**: 18-20px
- **Body**: 14-16px
- **Caption**: 12-14px
- **Small**: 10-12px

## Design Principles

1. **One-Handed Usage**: All interactive elements within thumb reach
2. **Clear Hierarchy**: Important information prominent, secondary details subtle
3. **Visual Feedback**: Every action provides immediate visual response
4. **Color Coding**: Categories instantly recognizable by color
5. **Minimal Clutter**: Clean, spacious layouts with generous padding
6. **Consistent Spacing**: Uniform gaps between elements (8px, 16px, 24px)
7. **Accessible Typography**: High contrast, readable font sizes
8. **Smooth Transitions**: Subtle animations for navigation and state changes
