#!/bin/bash

# Stripe Webhook Testing Script
# This script helps test various Stripe webhook scenarios

echo "🧪 Stripe Webhook Testing Script"
echo "================================"

# Check if stripe CLI is installed
if ! command -v stripe &> /dev/null; then
    echo "❌ Stripe CLI not found. Please install it first:"
    echo "   brew install stripe/stripe-cli/stripe"
    exit 1
fi

# Check if services are running
echo "✓ Checking if services are running..."
curl -s http://localhost:8080/health > /dev/null 2>&1
if [ $? -ne 0 ]; then
    echo "⚠️  Warning: Agent API might not be running on port 8080"
fi

echo ""
echo "Select a test scenario:"
echo "1. Trial Subscription Created"
echo "2. Subscription Updated (Plan Change)"
echo "3. Payment Succeeded"
echo "4. Payment Failed"
echo "5. Subscription Cancelled"
echo "6. Trial Ending (3 days before)"
echo "7. Run All Tests"
echo ""

read -p "Enter your choice (1-7): " choice

case $choice in
    1)
        echo "🚀 Triggering trial subscription creation..."
        stripe trigger customer.subscription.created
        ;;
    2)
        echo "🔄 Triggering subscription update..."
        stripe trigger customer.subscription.updated
        ;;
    3)
        echo "✅ Triggering payment success..."
        stripe trigger invoice.payment_succeeded
        ;;
    4)
        echo "❌ Triggering payment failure..."
        stripe trigger invoice.payment_failed
        ;;
    5)
        echo "🚫 Triggering subscription cancellation..."
        stripe trigger customer.subscription.deleted
        ;;
    6)
        echo "⏰ Triggering trial ending notification..."
        stripe trigger customer.subscription.trial_will_end
        ;;
    7)
        echo "🎯 Running all webhook tests..."
        echo ""
        
        echo "1️⃣ Trial subscription created..."
        stripe trigger customer.subscription.created
        sleep 2
        
        echo "2️⃣ Subscription updated..."
        stripe trigger customer.subscription.updated
        sleep 2
        
        echo "3️⃣ Payment succeeded..."
        stripe trigger invoice.payment_succeeded
        sleep 2
        
        echo "4️⃣ Payment failed..."
        stripe trigger invoice.payment_failed
        sleep 2
        
        echo "5️⃣ Trial ending..."
        stripe trigger customer.subscription.trial_will_end
        sleep 2
        
        echo "6️⃣ Subscription cancelled..."
        stripe trigger customer.subscription.deleted
        
        echo ""
        echo "✅ All tests completed!"
        ;;
    *)
        echo "Invalid choice. Please run the script again."
        exit 1
        ;;
esac

echo ""
echo "📝 Check your application logs and database for webhook processing results."
echo "💡 Tip: Run 'stripe listen --forward-to localhost:8080/webhook' in another terminal to see events."