# docker-registry-ui

A small web UI for browsing a privte Docker registry. The app lists repositories adn tags,
shows detailed image metadata, and provides a functionality to delete tags.

## Tech-Stack

- Node.js + TypeScript
- Express.js for backend
- EJS for frontend templating + TailwindCSS for styling
- Local development with docker compose

## Prerequisites

- Docker and Docker Compose
- Node.js and npm

## Docker Compose

The local development environment is set up using Docker Compose. \
The Docker Compose environment is defined in `.docker/compose.dev.yml`. \
Additionally, you need to create a `.docker/compose.dev.override.yml` file with all you environment variables and the
port mapping configured there. \
\
To create the override file, look at the `.docker/compose.dev.override.yml.example` file.

## NPM Commands

| Command              | Description                                                                 |
|----------------------|-----------------------------------------------------------------------------|
| `npm run dev:start`  | Starts the Docker Compose development environment and a TailwindCSS watcher |
| `npm run dev:stop`   | Stops the Docker Compose development                                        |
| `npm run dev:stop-v` | Stops the Docker Compose development and removes volumes                    |

## Building the App

To build the production docker image, run this command in the project root directory:
`docker build -f .docker/Dockerfile.prod -t IMAGE_NAME:TAG .`

## Important Note

Deleting tags in a Docker registry is deactivated by default. \
To enable tag deletion, you need to set this specifically in your `config.yml` of your Docker registry.

```yaml
...

storage:
  delete:
    enabled: true

...
```