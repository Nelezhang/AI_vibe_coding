# Todo App Proposal

## Project Vision

Build a simple, responsive todo app where people can organize their tasks, personalize how the app looks, and look back at earlier todo lists. The project is designed as a learning exercise using Next.js and MongoDB, with an AI-powered search feature.

## Core Features

- **Manage tasks:** Create, view, and edit todo lists and their tasks.
- **Save list history:** Keep previous versions of todo lists so users can review what their lists looked like earlier.
- **Personalize the appearance:** Let users choose different fonts and colors.
- **Search with AI:** Search tasks using everyday phrases, not only exact words.
- **Responsive layout:** Make the app usable on phones, tablets, and computers.

## User Stories

- As a user, I want to add and edit tasks so I can keep my todo list up to date.
- As a user, I want earlier versions of my list to be saved so I can review my task history.
- As a user, I want to choose fonts and colors so the app feels personal and comfortable to use.
- As a user, I want to search with a phrase like “tasks for school” so I can find related todos even when they do not use those exact words.
- As a user, I want the app to work well on my phone as well as my computer.

## Tech Stack

- **Next.js:** Builds the pages and handles the app's server-side features.
- **MongoDB:** Stores todo lists, tasks, appearance preferences, and saved list history.
- **AI search service:** Helps interpret a user's search phrase and find related tasks. Keep the AI integration behind a small server-side function so it can be changed or disabled while learning.

## Brief Notes on AI Integration

AI search can turn a natural-language phrase into useful search terms or compare its meaning with task descriptions. The app can then search the saved tasks in MongoDB and show the closest matches. Start with a basic MongoDB text search, then add an AI service for meaning-based search; this makes it easier to learn what AI adds. Keep any AI API key on the server, not in browser code, and show a helpful message if AI search is unavailable.
