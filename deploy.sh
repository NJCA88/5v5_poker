#!/bin/bash

# Build the frontend
echo "Building frontend..."
npm run build

# Check if user is logged into firebase
if ! command -v firebase &> /dev/null; then
    echo "Error: firebase-tools is not installed. Please install it with 'npm install -g firebase-tools'"
    exit 1
fi

echo "Deploying to Firebase Hosting..."
firebase deploy --only hosting

echo ""
echo "================================================================"
echo "Frontend deployed!"
echo "Now you need to deploy the backend."
echo "Here is how to deploy to Google Cloud Run:"
echo ""
echo "1. Export your Project ID:"
echo "   export PROJECT_ID=your-project-id"
echo ""
echo "2. Build the container:"
echo "   gcloud builds submit --tag gcr.io/\$PROJECT_ID/poker-server -f server/Dockerfile ."
echo ""
echo "3. Deploy to Cloud Run:"
echo "   gcloud run deploy poker-server \\"
echo "     --image gcr.io/\$PROJECT_ID/poker-server \\"
echo "     --platform managed \\"
echo "     --region us-central1 \\"
echo "     --allow-unauthenticated"
echo ""
echo "4. Copy the URL from Cloud Run output and update your .env.production file:"
echo "   VITE_SERVER_URL=https://your-cloud-run-url..."
echo ""
echo "5. Re-run this script to update the frontend with the new server URL."
echo "================================================================"
