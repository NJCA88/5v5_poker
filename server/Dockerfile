FROM node:20-slim

WORKDIR /app

# Copy root package files
COPY package*.json ./
COPY tsconfig*.json ./

# Install dependencies (including dev deps for tsx/typescript execution)
RUN npm install

# Copy server source
COPY server/ ./server/

# Expose port
EXPOSE 3001

# Run the server using the script defined in package.json or direct command
CMD ["npm", "run", "server"]
