#!/usr/bin/env node

/**
 * CRM Integration Setup Verification Script
 *
 * This script verifies that the CRM integration is working correctly,
 * including company name extraction from both Claude analysis and email domains.
 *
 * Usage:
 * tsx src/crm/verify-setup.ts
 */

import dotenv from "dotenv";
import ClaudeService from "./claude/claude-service";

// Load environment variables from .env file
dotenv.config();
import HubSpotService from "./hubspot/hubspot-service";

interface VerificationResult {
  component: string;
  status: "pass" | "fail" | "warning";
  message: string;
  details?: any;
}

class CRMVerification {
  private results: VerificationResult[] = [];

  private addResult(
    component: string,
    status: "pass" | "fail" | "warning",
    message: string,
    details?: any
  ) {
    this.results.push({ component, status, message, details });
  }

  async verifyEnvironmentVariables() {
    console.log("🔍 Checking environment variables...");

    // Check Claude API key
    if (process.env.ANTHROPIC_API_KEY) {
      this.addResult("Claude API", "pass", "ANTHROPIC_API_KEY is configured");
    } else {
      this.addResult(
        "Claude API",
        "warning",
        "ANTHROPIC_API_KEY is missing - will use fallback mode"
      );
    }

    // Check HubSpot API key
    if (process.env.HUBSPOT_ACCESS_TOKEN) {
      this.addResult(
        "HubSpot API",
        "pass",
        "HUBSPOT_ACCESS_TOKEN is configured"
      );
    } else {
      this.addResult(
        "HubSpot API",
        "warning",
        "HUBSPOT_ACCESS_TOKEN is missing - HubSpot integration will not work"
      );
    }

    // Check Express secret
    if (process.env.EXPRESS_SECRET) {
      this.addResult(
        "Express Security",
        "pass",
        "EXPRESS_SECRET is configured"
      );
    } else {
      this.addResult(
        "Express Security",
        "fail",
        "EXPRESS_SECRET is missing - API endpoints will not work"
      );
    }
  }

  async verifyClaudeIntegration() {
    console.log("🤖 Testing Claude integration...");

    if (!process.env.ANTHROPIC_API_KEY) {
      this.addResult(
        "Claude Integration",
        "warning",
        "Skipping Claude test - API key not configured"
      );
      return;
    }

    try {
      const claudeService = new ClaudeService();
      const mockData = {
        transcript: {
          id: "test-001",
          title: "Demo: AI Platform for TechCorp",
          date: Date.now(),
          duration: 30,
          transcript_url: "https://test.com",
          host_email: "demo@heysquib.com",
          organizer_email: "sales@heysquib.com",
          meeting_link: "https://meet.google.com/test",
          participants: ["john.doe@techcorp.com", "demo@heysquib.com"],
          summary: {
            short_overview: "Product demo for TechCorp",
            bullet_gist:
              "• Demonstrated AI capabilities\n• TechCorp showed interest\n• Next steps discussed",
            gist: "Had a great demo with John Doe from TechCorp. He was impressed with our AI platform capabilities and wants to discuss implementation. TechCorp is looking to improve their customer service automation.",
          },
        },
      };

      const analysis = await claudeService.analyzeMeeting(mockData);

      if (analysis) {
        this.addResult(
          "Claude Integration",
          "pass",
          "Claude analysis working correctly",
          {
            flowStage: analysis.flow_stage,
            participantCount: analysis.participants.length,
            hasCompanyData: analysis.participants.some((p) => p.company),
          }
        );

        // Check if company information is being extracted
        const participantsWithCompany = analysis.participants.filter(
          (p) => p.company
        );
        if (participantsWithCompany.length > 0) {
          this.addResult(
            "Claude Company Extraction",
            "pass",
            `Successfully extracted company info for ${participantsWithCompany.length} participants`,
            participantsWithCompany.map(
              (p) => `${p.first_name} ${p.last_name} at ${p.company}`
            )
          );
        } else {
          this.addResult(
            "Claude Company Extraction",
            "warning",
            "Claude analysis completed but no company information extracted"
          );
        }
      } else {
        this.addResult(
          "Claude Integration",
          "fail",
          "Claude analysis returned null"
        );
      }
    } catch (error) {
      this.addResult(
        "Claude Integration",
        "fail",
        `Claude integration failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  async verifyHubSpotIntegration() {
    console.log("🔗 Testing HubSpot integration...");

    if (!process.env.HUBSPOT_ACCESS_TOKEN) {
      this.addResult(
        "HubSpot Integration",
        "warning",
        "Skipping HubSpot test - API key not configured"
      );
      return;
    }

    try {
      const hubspotService = new HubSpotService();
      // We can't easily test actual HubSpot calls without affecting real data
      // So we'll test the internal logic instead
      this.addResult(
        "HubSpot Integration",
        "pass",
        "HubSpot service initialized successfully"
      );
    } catch (error) {
      this.addResult(
        "HubSpot Integration",
        "fail",
        `HubSpot initialization failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  async verifyCompanyExtractionLogic() {
    console.log("🏢 Testing company extraction logic...");

    try {
      const hubspotService = new HubSpotService();

      const testCases = [
        { email: "john@techcorp.com", expectedCompany: "Techcorp" },
        { email: "sarah@retail-plus.com", expectedCompany: "Retail Plus" },
        { email: "mike@acme-inc.org", expectedCompany: "Acme Inc" },
        { email: "user@gmail.com", expectedCompany: undefined },
        { email: "contact@yahoo.com", expectedCompany: undefined },
      ];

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
          participants: testCases.map((t) => t.email),
          summary: {
            short_overview: "Test",
            bullet_gist: "Test",
            gist: "Test meeting",
          },
        },
      };

      let passedTests = 0;
      const results: string[] = [];

      testCases.forEach((testCase) => {
        const contact = (hubspotService as any).createContactFromEmail(
          testCase.email,
          mockFirefliesData,
          null
        );
        const extractedCompany = contact.properties.company;
        const passed = extractedCompany === testCase.expectedCompany;

        if (passed) passedTests++;

        results.push(
          `${testCase.email}: Expected "${testCase.expectedCompany}", Got "${extractedCompany}" ${passed ? "✅" : "❌"}`
        );
      });

      if (passedTests === testCases.length) {
        this.addResult(
          "Company Extraction Logic",
          "pass",
          `All ${testCases.length} test cases passed`,
          results
        );
      } else {
        this.addResult(
          "Company Extraction Logic",
          "fail",
          `${passedTests}/${testCases.length} test cases passed`,
          results
        );
      }
    } catch (error) {
      this.addResult(
        "Company Extraction Logic",
        "fail",
        `Company extraction test failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  async verifyPromptUpdates() {
    console.log("📝 Verifying prompt updates...");

    try {
      // Test that prompts include company extraction instructions
      const { GeneralPrompt } = await import("./prompts/general-prompt");
      const { DemoPrompt } = await import("./prompts/demo-prompt");

      const generalPrompt = new GeneralPrompt();
      const demoPrompt = new DemoPrompt();

      const mockData = {
        transcript: {
          id: "test",
          title: "Test Meeting",
          date: Date.now(),
          duration: 30,
          transcript_url: "test",
          host_email: "test@heysquib.com",
          organizer_email: "test@heysquib.com",
          meeting_link: "test",
          participants: ["test@example.com"],
          summary: {
            short_overview: "Test",
            bullet_gist: "Test",
            gist: "Test",
          },
        },
      };

      const generalPromptText = generalPrompt.buildPrompt(mockData);
      const demoPromptText = demoPrompt.buildPrompt(mockData);

      // Check if prompts contain company extraction instructions
      const companyKeywords = ["company", "CompanyName", "email domain"];

      const generalHasCompanyInstructions = companyKeywords.some((keyword) =>
        generalPromptText.toLowerCase().includes(keyword.toLowerCase())
      );
      const demoHasCompanyInstructions = companyKeywords.some((keyword) =>
        demoPromptText.toLowerCase().includes(keyword.toLowerCase())
      );

      if (generalHasCompanyInstructions && demoHasCompanyInstructions) {
        this.addResult(
          "Prompt Updates",
          "pass",
          "Both prompts include company extraction instructions"
        );
      } else {
        this.addResult(
          "Prompt Updates",
          "fail",
          `Missing company instructions - General: ${generalHasCompanyInstructions}, Demo: ${demoHasCompanyInstructions}`
        );
      }
    } catch (error) {
      this.addResult(
        "Prompt Updates",
        "fail",
        `Prompt verification failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
    }
  }

  printResults() {
    console.log("\n📊 Verification Results:");
    console.log("=".repeat(60));

    let passCount = 0;
    let warningCount = 0;
    let failCount = 0;

    this.results.forEach((result) => {
      const icon =
        result.status === "pass"
          ? "✅"
          : result.status === "warning"
            ? "⚠️"
            : "❌";
      console.log(`${icon} ${result.component}: ${result.message}`);

      if (result.details) {
        if (Array.isArray(result.details)) {
          result.details.forEach((detail) => console.log(`   - ${detail}`));
        } else {
          console.log(`   Details: ${JSON.stringify(result.details, null, 2)}`);
        }
      }

      if (result.status === "pass") passCount++;
      else if (result.status === "warning") warningCount++;
      else failCount++;
    });

    console.log("=".repeat(60));
    console.log(
      `📈 Summary: ${passCount} passed, ${warningCount} warnings, ${failCount} failed`
    );

    if (failCount === 0) {
      console.log("🎉 CRM integration is ready to use!");
    } else {
      console.log(
        "🔧 Please fix the failed components before using the CRM integration."
      );
    }
  }

  async run() {
    console.log("🚀 CRM Integration Setup Verification");
    console.log("=".repeat(60));

    await this.verifyEnvironmentVariables();
    await this.verifyPromptUpdates();
    await this.verifyCompanyExtractionLogic();
    await this.verifyClaudeIntegration();
    await this.verifyHubSpotIntegration();

    this.printResults();
  }
}

// Run verification if this script is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const verification = new CRMVerification();
  verification.run().catch(console.error);
}

export default CRMVerification;
