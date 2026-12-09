# The image OSS Scanner audits Trazum in (.oss-scanner/threat_model.md).
#
# The audit runs with no network, so everything the build and the tests need
# is fetched here: the whole workspace is installed with its dev dependencies
# and every package is built. `npm run test -w @trazum/core` (or -w @trazum/cli,
# -w @trazum/mcp) then runs offline in the container this leaves.
#
# Built from the repository root, like the root Dockerfile. That one builds the
# web app for production and its .dockerignore drops every `test` directory;
# Dockerfile.dockerignore beside this file replaces it for this build, so the
# tests are in the context.

# node:26-alpine, by the same digest as the root Dockerfile (#874).
# Dependabot raises the digest with the tag.
FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5

# git: a few repository tests read history, and say so when there is none.
# bash: the status line and the filter pipeline the CLI installs are bash scripts.
RUN apk add --no-cache bash git

WORKDIR /src
COPY . .
RUN npm ci && npm run build

CMD ["sh"]
