FROM node:22-alpine
WORKDIR /app
COPY package.json LICENSE README.md ./
COPY bin ./bin
COPY examples ./examples
ENTRYPOINT ["node", "./bin/videotoken-mcp.mjs"]
