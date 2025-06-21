#!/usr/bin/env node

/**
 * Test script for CRM Integration (Claude + HubSpot)
 *
 * Usage:
 * npm run test:crm
 * tsx src/crm/test-crm-integration.ts
 * tsx src/crm/test-crm-integration.ts demo
 * tsx src/crm/test-crm-integration.ts discovery
 * tsx src/crm/test-crm-integration.ts all
 */

import fetch from "node-fetch";

const BASE_URL = process.env.API_BASE_URL || "http://localhost:8080";
const CRM_ENDPOINT = `${BASE_URL}/crm/process-meeting`;

// Sample meeting scenarios for testing
const MEETING_SCENARIOS = {
  demo: {
    meetingId: "demo-meeting-001",
    eventType: "transcript.completed",
    clientReferenceId: "test-demo",
    data: {
      transcript: {
        id: "demo-transcript-001",
        title: "Product Demo - AI Agent Platform",
        date: Date.now() - 1000 * 60 * 60, // 1 hour ago
        duration: 45.5,
        transcript_url: "https://app.fireflies.ai/view/demo-001",
        host_email: "demo@heysquib.com",
        organizer_email: "sales@heysquib.com",
        meeting_link: "https://meet.google.com/demo-001",
        participants: [
          "john.smith@techcorp.com",
          "sarah.johnson@techcorp.com",
          "demo@heysquib.com",
        ],
        summary: {
          short_overview: "Product demonstration of AI agent capabilities",
          bullet_gist:
            "• Showed AI agent creation workflow\n• Demonstrated voice conversation features\n• Explained integration capabilities\n• Discussed pricing and implementation timeline\n• Sarah expressed interest in pilot program",
          gist: "This was a comprehensive product demonstration of our AI agent platform for TechCorp. John Smith, the CTO, and Sarah Johnson, the Product Manager, joined the call. We walked through the entire agent creation process, demonstrated live voice conversations, and showed various integration options. The team was particularly impressed with the natural language processing capabilities and the ease of setup. Sarah mentioned they're looking to implement this for their customer support team and would like to discuss a pilot program. They requested a follow-up technical deep-dive session next week.",
        },
      },
    },
  },

  discovery: {
    meetingId: "discovery-meeting-002",
    eventType: "transcript.completed",
    clientReferenceId: "test-discovery",
    data: {
      transcript: {
        id: "discovery-transcript-002",
        title: "Discovery Call - Digital Transformation Needs",
        date: Date.now() - 1000 * 60 * 60 * 2, // 2 hours ago
        duration: 30.0,
        transcript_url: "https://app.fireflies.ai/view/discovery-002",
        host_email: "discovery@heysquib.com",
        organizer_email: "sales@heysquib.com",
        meeting_link: "https://meet.google.com/discovery-002",
        participants: ["mike.wilson@retailplus.com", "discovery@heysquib.com"],
        summary: {
          short_overview:
            "Discovery call to understand digital transformation requirements",
          bullet_gist:
            "• Current customer service challenges with 200+ daily inquiries\n• Looking to automate initial customer interactions\n• Budget range $5k-15k monthly\n• Decision timeline is Q1 2024\n• Mike will involve IT team in next discussion",
          gist: "Had an excellent discovery call with Mike Wilson, the Customer Experience Director at RetailPlus. They're experiencing significant growth and their customer service team is overwhelmed with 200+ daily inquiries. Mike explained they're looking for an AI solution to handle initial customer interactions, FAQs, and order status inquiries. Their current pain points include long wait times, inconsistent responses, and high agent turnover. Budget-wise, they're comfortable with $5k-15k monthly investment. Decision timeline is Q1 2024, and Mike mentioned he'll need to involve their IT Director in the next conversation. This looks like a strong qualified lead.",
        },
      },
    },
  },

  networking: {
    meetingId: "networking-meeting-003",
    eventType: "transcript.completed",
    clientReferenceId: "test-networking",
    data: {
      transcript: {
        id: "networking-transcript-003",
        title: "Coffee Chat - Industry Connections",
        date: Date.now() - 1000 * 60 * 60 * 3, // 3 hours ago
        duration: 20.0,
        transcript_url: "https://app.fireflies.ai/view/networking-003",
        host_email: "networking@heysquib.com",
        organizer_email: "team@heysquib.com",
        meeting_link: "https://meet.google.com/networking-003",
        participants: ["alex.rivera@startupfund.vc", "networking@heysquib.com"],
        summary: {
          short_overview:
            "Networking conversation with venture capital professional",
          bullet_gist:
            "• Alex shared insights about AI investment trends\n• Discussed potential portfolio company introductions\n• Exchanged contacts for future collaboration\n• Alex mentioned interest in following our growth\n• Scheduled follow-up for next month",
          gist: "Great networking call with Alex Rivera from StartupFund VC. We discussed the current AI landscape, investment trends, and potential synergies. Alex has several portfolio companies that might benefit from our AI agent platform and offered to make introductions. The conversation was very collaborative - we shared insights about the market and discussed potential partnership opportunities. Alex expressed genuine interest in following our growth and staying connected. We agreed to reconnect next month to explore specific collaboration opportunities.",
        },
      },
    },
  },

  quickchat: {
    meetingId: "quickchat-meeting-004",
    eventType: "transcript.completed",
    clientReferenceId: "test-quickchat",
    data: {
      transcript: {
        id: "quickchat-transcript-004",
        title: "Quick Check-in - Project Status",
        date: Date.now() - 1000 * 60 * 30, // 30 minutes ago
        duration: 10.0,
        transcript_url: "https://app.fireflies.ai/view/quickchat-004",
        host_email: "quickchat@heysquib.com",
        organizer_email: "support@heysquib.com",
        meeting_link: "https://meet.google.com/quickchat-004",
        participants: [
          "lisa.chen@existingclient.com",
          "quickchat@heysquib.com",
        ],
        summary: {
          short_overview: "Brief status update on ongoing implementation",
          bullet_gist:
            "• Implementation going smoothly\n• Testing phase scheduled for next week\n• Lisa requested minor configuration change\n• No blockers or issues identified\n• Next check-in scheduled for Friday",
          gist: "Quick 10-minute check-in with Lisa Chen from our existing client ExistingClient.com. The AI agent implementation is progressing well and they're excited about the initial results. Lisa mentioned the testing phase is scheduled for next week and requested a minor configuration change to the conversation flow. No major issues or blockers identified. We scheduled our next check-in for Friday to review the testing results.",
        },
      },
    },
  },

  hiring: {
    meetingId: "hiring-meeting-005",
    eventType: "transcript.completed",
    clientReferenceId: "test-hiring",
    data: {
      transcript: {
        id: "hiring-transcript-005",
        title: "Interview - Senior AI Engineer Position",
        date: Date.now() - 1000 * 60 * 60 * 4, // 4 hours ago
        duration: 60.0,
        transcript_url: "https://app.fireflies.ai/view/hiring-005",
        host_email: "hiring@heysquib.com",
        organizer_email: "hr@heysquib.com",
        meeting_link: "https://meet.google.com/hiring-005",
        participants: [
          "david.park@gmail.com",
          "hiring@heysquib.com",
          "technical@heysquib.com",
        ],
        summary: {
          short_overview: "Technical interview for Senior AI Engineer role",
          bullet_gist:
            "• David has 8 years experience in AI/ML development\n• Strong background in NLP and conversational AI\n• Excellent problem-solving during technical assessment\n• Cultural fit seems very good\n• Salary expectations align with our budget\n• References check needed before final decision",
          gist: "Excellent interview with David Park for our Senior AI Engineer position. David brings 8 years of experience in AI/ML development with a strong focus on NLP and conversational AI systems. During the technical assessment, he demonstrated excellent problem-solving skills and deep understanding of transformer architectures. His previous work at AI startups aligns well with our technology stack. Cultural fit seems very strong - he's collaborative, asks thoughtful questions, and shows genuine enthusiasm for our mission. Salary expectations are within our budget range. Next steps are reference checks and final decision by end of week.",
        },
      },
    },
  },
};

async function testCRMEndpoint(scenarioName: string, meetingData: any) {
  console.log(`\n🧪 Testing ${scenarioName} scenario...`);
  console.log(
    `📧 Participants: ${meetingData.data.transcript.participants.join(", ")}`
  );
  console.log(`⏱️  Duration: ${meetingData.data.transcript.duration} minutes`);

  try {
    const response = await fetch(CRM_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(meetingData),
    });

    const result = await response.json();

    if (response.ok) {
      console.log(`✅ ${scenarioName} test successful!`);
      console.log(`📊 Status: ${response.status}`);
      console.log(
        `👥 Processed contacts: ${result.data.hubspotResult.contactCount}`
      );

      if (result.data.claudeAnalysis) {
        console.log(`🤖 Claude Analysis:`);
        console.log(`   Flow Stage: ${result.data.claudeAnalysis.flow_stage}`);
        console.log(
          `   Next Stage: ${result.data.claudeAnalysis.next_possible_stage}`
        );
        console.log(
          `   Participants: ${result.data.claudeAnalysis.participants.length}`
        );
        result.data.claudeAnalysis.participants.forEach((p: any) => {
          console.log(`     - ${p.first_name} ${p.last_name} (${p.email})`);
        });
      }

      if (
        result.data.hubspotResult.errors &&
        result.data.hubspotResult.errors.length > 0
      ) {
        console.log(`⚠️  HubSpot Errors:`);
        result.data.hubspotResult.errors.forEach((error: string) => {
          console.log(`   - ${error}`);
        });
      }
    } else {
      console.log(`❌ ${scenarioName} test failed!`);
      console.log(`📊 Status: ${response.status}`);
      console.log(`🔍 Error: ${JSON.stringify(result, null, 2)}`);
    }
  } catch (error) {
    console.log(`💥 ${scenarioName} test error!`);
    console.error(`Error: ${error}`);
  }
}

async function testHealthCheck() {
  console.log("\n🏥 Testing CRM health check...");
  try {
    const response = await fetch(`${BASE_URL}/crm/hubspot/health`);
    const result = await response.json();

    if (response.ok) {
      console.log("✅ Health check passed!");
    } else {
      console.log("❌ Health check failed!");
      console.log(`Error: ${JSON.stringify(result, null, 2)}`);
    }
  } catch (error) {
    console.log("💥 Health check error!");
    console.error(`Error: ${error}`);
  }
}

async function main() {
  const scenario = process.argv[2] || "demo";

  console.log("🚀 CRM Integration Test Suite");
  console.log(`📡 API Base URL: ${BASE_URL}`);
  console.log(`🎯 Testing scenario: ${scenario}`);

  // Test health check first
  await testHealthCheck();

  if (scenario === "all") {
    console.log("\n📋 Running all test scenarios...");
    for (const [name, data] of Object.entries(MEETING_SCENARIOS)) {
      await testCRMEndpoint(name, data);
      // Add delay between tests to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  } else if (MEETING_SCENARIOS[scenario as keyof typeof MEETING_SCENARIOS]) {
    await testCRMEndpoint(
      scenario,
      MEETING_SCENARIOS[scenario as keyof typeof MEETING_SCENARIOS]
    );
  } else {
    console.log(`❌ Unknown scenario: ${scenario}`);
    console.log(
      `📋 Available scenarios: ${Object.keys(MEETING_SCENARIOS).join(", ")}, all`
    );
    process.exit(1);
  }

  console.log("\n🏁 Test suite completed!");
}

// Run the tests
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { MEETING_SCENARIOS, testCRMEndpoint };
