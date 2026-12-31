# LiftJourn (Mobile Application)

<!-- TODO: add link when info site is back -->

## Overview
LiftJourn is a native workout app I designed and built as a solo developer. Users can create workout routines, track workouts, and view friends' completed workouts. The app has a free version and a premium version; premium adds more AI and statistical analysis. I learned Django, Vue.js, and Expo while building it.

LiftJourn was released on the iOS App Store. I also built an informational website for LiftJourn users with Nuxt.js and Tailwind CSS.

## Features
- User authentication and authorization
- Workout routine creation and management
- Workout tracking and progress visualization
- Social features for viewing friends' workouts
- AI-enhanced exercise tracking, including personalized workout routines, exercise statistical analysis, and workout autofill based on past data

## Project Milestones
- **March 2024** — Started production on the Django backend and Vue.js frontend
- **May 2024** — Deployed the Django backend and Vue.js frontend to DigitalOcean
- **Early June 2024** — Discontinued the Vue.js beta to build a native app instead of a web app
- **Early June 2024** — Started the Expo version of LiftJourn
- **Mid June 2024** — Integrated the ChatGPT API for the app's AI features
- **August 2024** — Cleaned up frontend and backend code before beta and added caching
- **Mid September 2024** — Applied beta tester feedback, including new features and bug fixes
- **September 22, 2024** — Released LiftJourn version 1.0.0 on the Apple App Store

## Technology Stack

### Expo mobile app
I rebuilt LiftJourn as a native app with Expo after discontinuing the Vue.js web beta. The Expo frontend consumes the same Django REST API the Vue.js app used. I developed on Windows and tested on an iPhone with Expo Go, including development builds for device features.

### Nuxt.js informational site
I built the LiftJourn informational site with Nuxt.js and Tailwind CSS. The site used static generation and was deployed as a static site on DigitalOcean App Platform.

### Django REST backend
The backend is Django with Django REST Framework. The Expo app consumes that API. I used Django's ORM, admin, routing, and built-in security features while building the API.

### PostgreSQL and Redis
PostgreSQL is the database. I added Redis caching to improve API and database response times.

### OpenAI GPT-4o-mini
LiftJourn used the GPT-4o-mini API for personalized workout routines, exercise statistical analysis, and workout autofill based on past data.

### DigitalOcean App Platform
I deployed the Django backend on DigitalOcean App Platform, then added a static site for the frontend through their CDN. Pushes to the main GitHub branch rebuild and redeploy the app.

## Services
- **GitHub**: application code is stored in a private repository
- **Gmail API**: a Google Cloud service account sends registration verification email from a noreply address, with SPF, DKIM, and DMARC records
- **Namecheap**: domain registration and DNS

## Future Plans
- Additional social features, such as viewing friends' profiles and challenging friends
- More workout tracking statistics for premium users
- UI and UX improvements based on user feedback
