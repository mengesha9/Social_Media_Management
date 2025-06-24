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
 * tsx src/crm/test-crm-integration.ts claude-only
 */

import dotenv from "dotenv";
import fetch from "node-fetch";

// Load environment variables from .env file
dotenv.config();
import ClaudeService from "./claude/claude-service";
import HubSpotService from "./hubspot/hubspot-service";

const BASE_URL = process.env.API_BASE_URL || "http://localhost:8081";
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
          "demo@heysquib.com",
        ],
        summary: {
          short_overview: "Product demo of AI agent capabilities",
          bullet_gist:
            "• Showed AI agent creation workflow\n• Demonstrated voice conversation features\n• Explained integration capabilities\n• Discussed pricing and implementation timeline\n• Sarah expressed interest in pilot program",
          gist: "This was a comprehensive product demonstration of our AI agent platform for TechCorp. John Smith, the CTO at TechCorp, and Sarah Johnson, the Product Manager from TechCorp, joined the call. We walked through the entire agent creation process, demonstrated live voice conversations, and showed various integration options. The TechCorp team was particularly impressed with the natural language processing capabilities and the ease of setup. Sarah mentioned they're looking to implement this for their customer support team at TechCorp and would like to discuss a pilot program. They requested a follow-up technical deep-dive session next week.",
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
        participants: ["mike.wilson@foundersinc.com", "discovery@heysquib.com"],
        summary: {
          short_overview:
            "Discovery call to understand digital transformation requirements",
          bullet_gist:
            "• Current customer service challenges with 200+ daily inquiries\n• Looking to automate initial customer interactions\n• Budget range $5k-15k monthly\n• Decision timeline is Q1 2024\n• Mike will involve IT team in next discussion",
          gist: "Had an excellent discovery call with Mike Wilson, the Customer Experience Director at RetailPlus. RetailPlus is experiencing significant growth and their customer service team is overwhelmed with 200+ daily inquiries. Mike explained that RetailPlus is looking for an AI solution to handle initial customer interactions, FAQs, and order status inquiries. Their current pain points at RetailPlus include long wait times, inconsistent responses, and high agent turnover. Budget-wise, RetailPlus is comfortable with $5k-15k monthly investment. Decision timeline is Q1 2024, and Mike mentioned he'll need to involve their IT Director from RetailPlus in the next conversation. This looks like a strong qualified lead.",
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

  internal: {
    meetingId: "internal-meeting-006",
    eventType: "transcript.completed",
    clientReferenceId: "test-internal",
    data: {
      transcript: {
        id: "internal-transcript-006",
        title: "Weekly Team Meeting - Product Roadmap",
        date: Date.now() - 1000 * 60 * 45, // 45 minutes ago
        duration: 30.0,
        transcript_url: "https://app.fireflies.ai/view/internal-006",
        host_email: "manager@heysquib.com",
        organizer_email: "pm@squiblabs.ai",
        meeting_link: "https://meet.google.com/internal-006",
        participants: [
          "dev1@heysquib.com",
          "dev2@squiblabs.ai",
          "designer@heysquib.com",
          "pm@squiblabs.ai",
        ],
        summary: {
          short_overview:
            "Weekly team sync on product roadmap and sprint planning",
          bullet_gist:
            "• Reviewed Q1 roadmap priorities\n• Sprint 23 retrospective - completed 18 story points\n• Discussed API rate limiting solution\n• New customer dashboard feature to be prioritized\n• Team agreed on architecture approach for scaling",
          gist: "Weekly team meeting focused on product roadmap and sprint planning. The team reviewed Q1 priorities with the new customer dashboard feature moving to the top of the backlog based on customer feedback. Sprint 23 retrospective showed good velocity with 18 story points completed. Main discussion centered around the API rate limiting issue - dev2 presented a solution using Redis caching which the team agreed to implement. Designer shared mockups for the new onboarding flow which received positive feedback. PM outlined the timeline for the next release targeting end of month. Team morale is high and everyone is aligned on priorities.",
        },
      },
    },
  },

  demoSpecialized: {
    meetingId: "demo-meeting-007",
    eventType: "transcript.completed",
    clientReferenceId: "test-demo-specialized",
    data: {
      transcript: {
        id: "demo-transcript-007",
        title: "Demo: AI Agent Platform for testing1resents", // Contains "Demo" to trigger specialized prompt
        date: Date.now() - 1000 * 60 * 90, // 90 minutes ago
        duration: 40.0,
        transcript_url: "https://app.fireflies.ai/view/demo-007",
        host_email: "demo@heysquib.com",
        organizer_email: "sales@heysquib.com",
        meeting_link: "https://meet.google.com/demo-007",
        participants: [
          "robert.jones@testing1.com",
          "emily.watson@testing1.com",
          "demo@heysquib.com",
        ],
        summary: {
          short_overview: "Specialized demo focusing on financial use cases",
          bullet_gist:
            "• Demonstrated compliance features for financial services\n• Showed integration with existing banking systems\n• Emily was impressed with security features\n• Robert asked about audit trails and data retention\n• They want to involve their compliance team next week",
          gist: "Highly successful demo tailored for testing1's specific needs in the financial services sector. Robert Jones (VP of Technology at testing1) and Emily Watson (Head of Digital Innovation at testing1) were both present. We focused the demo on compliance features, security protocols, and integration capabilities with testing1's existing banking systems. Emily was particularly impressed with our SOC2 compliance and end-to-end encryption. Robert from testing1 asked detailed questions about audit trails, data retention policies, and GDPR compliance which we addressed thoroughly. testing1 is very interested but needs to involve their compliance team before moving forward. We scheduled a technical deep-dive for next week with testing1's security team.",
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
        "X-Express-Secret": process.env.EXPRESS_SECRET || "",
      },
      body: JSON.stringify(meetingData),
    });

    const result = await response.json();

    if (response.ok) {
      console.log(`✅ ${scenarioName} test successful!`);
      console.log(`📊 Status: ${response.status}`);

      // Check if it was an internal meeting
      if (result.data.isInternal) {
        console.log(`🏢 Internal meeting - sent to Slack`);
      } else if (result.data.hubspotResult) {
        console.log(
          `👥 Processed contacts: ${result.data.hubspotResult.contactCount}`
        );
        if (result.data.hubspotResult.companyCount) {
          console.log(
            `🏢 Processed companies: ${result.data.hubspotResult.companyCount}`
          );
        }
      }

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
          console.log(
            `     - ${p.first_name} ${p.last_name} (${p.email})${p.company ? ` at ${p.company}` : ""}`
          );
        });
      }

      if (
        result.data.hubspotResult?.errors &&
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
    const response = await fetch(`${BASE_URL}/crm/hubspot/health`, {
      headers: {
        "X-Express-Secret": process.env.EXPRESS_SECRET || "",
      },
    });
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

async function testClaudeAnalysisDirectly(
  scenarioName: string,
  meetingData: any
) {
  console.log(`\n🤖 Testing Claude analysis directly for ${scenarioName}...`);

  try {
    const claudeService = new ClaudeService();
    const analysis = await claudeService.analyzeMeeting(meetingData.data);

    if (analysis) {
      console.log(`✅ Claude analysis successful!`);
      console.log(`📊 Flow Stage: ${analysis.flow_stage}`);
      console.log(`🔄 Next Stage: ${analysis.next_possible_stage}`);
      console.log(`👥 Participants: ${analysis.participants.length}`);

      analysis.participants.forEach((p) => {
        console.log(
          `     - ${p.first_name} ${p.last_name} (${p.email})${p.company ? ` at ${p.company}` : " [No company]"}`
        );
      });
    } else {
      console.log(`❌ Claude analysis failed - returned null`);
    }
  } catch (error) {
    console.log(`💥 Claude analysis error!`);
    console.error(`Error: ${error}`);
  }
}

async function testCompanyExtractionLogic() {
  console.log(`\n🏢 Testing company extraction logic...`);

  const hubspotService = new HubSpotService();
  const testEmails = [
    "john.smith@techcorp.com",
    "sarah.johnson@retail-plus.com",
    "mike.wilson@acme-inc.org",
    "alex.rivera@startupfund.vc",
    "user@gmail.com",
    "contact@yahoo.com",
    "david.park@finance-corp.io",
  ];

  testEmails.forEach((email) => {
    // Create a test contact to see company extraction
    const mockFirefliesData = {
      transcript: {
        id: "test",
        title: "Test Meeting",
        date: Date.now(),
        duration: 30,
        transcript_url: "test",
        host_email: "test@heysquib.com",
        organizer_email: "test@heysquib.com",
        meeting_link: "test",
        participants: [email],
        summary: {
          short_overview: "Test",
          bullet_gist: "Test",
          gist: "Test meeting",
        },
      },
    };

    const contact = (hubspotService as any).createContactFromEmail(
      email,
      mockFirefliesData,
      null
    );
    console.log(
      `     📧 ${email} → Company: ${contact.properties.company || "[No company extracted]"}`
    );
  });
}

async function testCRMWithoutClaude() {
  console.log(
    `\n🔧 Testing CRM integration without Claude API (fallback mode)...`
  );

  const hubspotService = new HubSpotService();
  const testScenario = MEETING_SCENARIOS.demo;

  console.log(`📧 Processing emails from demo scenario...`);
  console.log(
    `   Participants: ${testScenario.data.transcript.participants.join(", ")}`
  );

  // Extract emails like the HubSpot service does
  const emails = (hubspotService as any).extractEmailsFromFirefliesData(
    testScenario.data
  );
  console.log(`   Extracted emails: ${emails.join(", ")}`);

  // Test contact creation without Claude data (fallback mode)
  emails.forEach((email: string) => {
    const contact = (hubspotService as any).createContactFromEmail(
      email,
      testScenario.data,
      null
    );
    console.log(`   📧 ${email}:`);
    console.log(
      `      👤 Name: ${contact.properties.firstname} ${contact.properties.lastname}`
    );
    console.log(
      `      🏢 Company: ${contact.properties.company || "[No company]"}`
    );
    console.log(`      📊 Lifecycle: ${contact.properties.lifecyclestage}`);
  });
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
  } else if (scenario === "claude-only") {
    console.log("\n📋 Running Claude-only test scenarios...");
    for (const [name, data] of Object.entries(MEETING_SCENARIOS)) {
      await testClaudeAnalysisDirectly(name, data);
      // Add delay between tests to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  } else if (scenario === "company-test") {
    await testCompanyExtractionLogic();
  } else if (scenario === "without-claude") {
    await testCRMWithoutClaude();
  } else if (MEETING_SCENARIOS[scenario as keyof typeof MEETING_SCENARIOS]) {
    await testCRMEndpoint(
      scenario,
      MEETING_SCENARIOS[scenario as keyof typeof MEETING_SCENARIOS]
    );
  } else {
    console.log(`❌ Unknown scenario: ${scenario}`);
    console.log(
      `📋 Available scenarios: ${Object.keys(MEETING_SCENARIOS).join(", ")}, all, claude-only, company-test, without-claude`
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
