/**
 * Seed script to populate default referral tier configuration
 * Run this after the migration is applied to set up the default tiers
 */

import { db, referralTierConfigTable } from "./index"

async function seedReferralTiers() {
  console.log("Seeding referral tier configuration...")

  try {
    // Check if tiers already exist
    const existingTiers = await db.query.referralTierConfigTable.findMany()

    if (existingTiers.length > 0) {
      console.log("Tiers already exist. Skipping seed.")
      return
    }

    // Insert default tier configuration
    await db.insert(referralTierConfigTable).values([
      {
        tier: "tier_1",
        minReferrals: 1,
        maxReferrals: 3,
        verificationRewardType: "credit",
        verificationRewardAmount: "50.00", // 1-month platform credit (approximate value, can be adjusted per plan)
        verificationRewardDescription: "1-month platform credit for referral verification",
        activationRewardType: "credit",
        activationRewardAmount: "100.00",
        activationRewardDescription: "$100 credit per activated referral",
        referredUserRewardType: "discount",
        referredUserRewardPercentage: 10,
        referredUserRewardDescription: "10% discount on first month",
        isActive: true,
      },
      {
        tier: "tier_2",
        minReferrals: 4,
        maxReferrals: 9,
        verificationRewardType: "credit",
        verificationRewardAmount: "50.00", // 1-month platform credit (approximate value, can be adjusted per plan)
        verificationRewardDescription: "1-month platform credit for referral verification",
        activationRewardType: "credit",
        activationRewardAmount: "150.00",
        activationRewardDescription: "$150 credit per activated referral",
        referredUserRewardType: "discount",
        referredUserRewardPercentage: 10,
        referredUserRewardDescription: "10% discount on first month",
        isActive: true,
      },
      {
        tier: "tier_3",
        minReferrals: 10,
        maxReferrals: null,
        verificationRewardType: "credit",
        verificationRewardAmount: "50.00", // 1-month platform credit (approximate value, can be adjusted per plan)
        verificationRewardDescription: "1-month platform credit for referral verification",
        activationRewardType: "credit",
        activationRewardAmount: "200.00",
        activationRewardDescription: "$200 credit per activated referral",
        referredUserRewardType: "discount",
        referredUserRewardPercentage: 10,
        referredUserRewardDescription: "10% discount on first month",
        isActive: true,
      },
    ])

    console.log("✅ Successfully seeded referral tier configuration!")
    console.log("Created tiers: tier_1, tier_2, tier_3")
  } catch (error) {
    console.error("Error seeding referral tiers:", error)
    throw error
  }
}

// Run the seed function
seedReferralTiers()
  .then(() => {
    console.log("Seed completed")
    process.exit(0)
  })
  .catch((error) => {
    console.error("Seed failed:", error)
    process.exit(1)
  })
