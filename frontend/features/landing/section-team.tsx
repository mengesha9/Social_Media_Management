"use client"

import { motion } from "motion/react"
import React from "react"

const team = [
  {
    name: "Matt Gacek",
    role: "CEO & Technical Co-founder",
    description: "Built and sold an AI therapy app at 19. Discovered humanity's shifting relationship with digital identity when men opened up more to AI therapists than humans.",
    highlights: [
      "Acqui-hired at 19",
      "2 years at MindPalace/Miri Health studying digital twins",
      "First-generation American who automated his entire college degree"
    ]
  },
  {
    name: "Jack Haymart",
    role: "CBO & Business Focused Co-founder",
    description: "Drove $20M+ growth in strategy consulting by analyzing 100K+ invoices. Discovered how businesses actually spend - not how they claim to.",
    highlights: [
      "$20M+ B2B growth driven",
      "Built GTM frameworks based on customer psychology",
      "Pattern recognition across 100K+ purchasing decisions"
    ]
  },
  {
    name: "Alec Skriloff",
    role: "COO & Technical Co-founder",
    description: "Built AI motion-tracking for golf swings. Managed $200K+ campaigns learning how minds move and markets respond.",
    highlights: [
      "$200K+ marketing campaigns managed",
      "AI systems translating motion to digital insights",
      "Behavioral trend analysis at scale"
    ]
  }
]

const SectionTeam: React.FC = () => {
  return (
    <section className="relative w-full py-12 sm:py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="mb-12"
        >
          <span className="text-primary font-medium text-sm sm:text-base">The Team</span>
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight md:text-5xl lg:text-6xl mt-2 mb-3 sm:mb-4">
            Pattern Recognition + Obsessive Execution
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg md:text-xl !leading-7 sm:!leading-8 max-w-3xl">
            We're not three guys who met at a hackathon. We're three pattern recognizers who've been preparing 
            for this moment our entire careers. Living in a Brooklyn apartment. Nobody taking salary. Everyone all-in on equity.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {team.map((member, index) => (
            <motion.div
              key={member.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ 
                duration: 0.5, 
                delay: index * 0.1,
                ease: "easeOut"
              }}
              viewport={{ once: true }}
              className="group relative bg-gradient-to-b from-muted/50 to-muted/30 hover:from-muted/70 hover:to-muted/50 rounded-lg border border-border overflow-hidden transition-all duration-200 hover:shadow-lg hover:border-primary/30"
            >
              <article className="p-8">
                <div className="mb-6">
                  <h3 className="text-xl font-semibold text-foreground mb-1">{member.name}</h3>
                  <p className="text-sm font-medium text-primary">{member.role}</p>
                </div>
                <p className="text-sm text-muted-foreground !leading-relaxed mb-6">
                  {member.description}
                </p>
                <div className="space-y-3">
                  {member.highlights.map((highlight, i) => (
                    <div key={i} className="flex items-start">
                      <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0 mr-3" />
                      <p className="text-sm text-foreground/80 !leading-relaxed">{highlight}</p>
                    </div>
                  ))}
                </div>
              </article>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          viewport={{ once: true }}
          className="mt-12 relative overflow-hidden rounded-lg border border-primary/20 bg-gradient-to-r from-primary/10 to-primary/5 p-8"
        >
          <div className="relative z-10 text-center">
            <h3 className="text-xl font-semibold text-foreground mb-2">The Fourth Co-Founder</h3>
            <p className="text-base text-muted-foreground max-w-2xl mx-auto">
              We built a digital twin of our founding team. Already better at follow-ups than we are. 
              Proof that the technology works - even on us.
            </p>
          </div>
          <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -left-12 -bottom-12 h-32 w-32 rounded-full bg-primary/20 blur-3xl" />
        </motion.div>
      </div>
    </section>
  )
}

export default SectionTeam