const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Database setup
const dbPath = path.join(__dirname, 'database.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  } else {
    console.log('📁 Connected to SQLite database.');
  }
});

// Enable foreign key constraints - CRITICAL FIX
db.run('PRAGMA foreign_keys = ON', (err) => {
  if (err) {
    console.error('❌ Error enabling foreign keys:', err.message);
  } else {
    console.log('✅ Foreign key constraints enabled');
  }
});

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ==================== UTILITY FUNCTIONS ====================

// ENHANCED Groq AI integration for Business Ideas
async function generateBusinessIdeas(fourPsData, requestedCount = 10) {
  try {
    if (!process.env.GROQ_API_KEY) {
      throw new Error('Groq API key not configured');
    }

    const prompt = `Create exactly ${requestedCount} innovative business ideas for someone in Sri Lanka with these details:

PASSION: ${fourPsData.passion}
PAIN: ${fourPsData.pain}  
PROFESSION: ${fourPsData.profession}
PEN: ${fourPsData.pen}

Requirements:
- Generate exactly ${requestedCount} ideas (no more, no less)
- Each idea must be realistic and suitable for Sri Lanka market
- Startup cost must be under LKR 500,000
- Ideas should leverage the person's unique 4Ps combination
- Focus on solving real problems people face
- Use simple English and clear structure

Format each idea EXACTLY like this:

IDEA 1
Name: [Business Name using simple English]
Description: [Clear one sentence description]
Target: [Specific target customer group in Sri Lanka]
Why: [Why this fits their 4Ps profile]
Cost: LKR [specific amount under 500000]
Steps: [Concrete first step]

IDEA 2
Name: [Business Name]
Description: [Clear description]
Target: [Specific target customers]
Why: [Why this fits their profile]
Cost: LKR [specific amount]
Steps: [First step]

Continue this pattern for all ${requestedCount} ideas (IDEA 1 through IDEA ${requestedCount}).`;

    console.log(`🚀 Generating ${requestedCount} ideas using Groq AI...`);
    
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages: [
          {
            role: "system", 
            content: "You are an expert business consultant specializing in Sri Lankan market. Always provide practical, actionable business ideas. Generate exactly the requested number of ideas."
          },
          {
            role: "user", 
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: requestedCount * 400, // Scale tokens with idea count
        top_p: 0.9
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Groq API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    let generatedText = data.choices[0]?.message?.content;

    if (!generatedText) {
      throw new Error('No content received from Groq API');
    }

    console.log('📝 Groq Response Length:', generatedText.length);

    const ideas = parseSimpleFormat(generatedText, requestedCount);
    console.log(`✅ Parsed ${ideas.length} ideas from Groq response`);

    // Ensure we have exactly the requested count
    if (ideas.length < requestedCount) {
      console.log(`⚠️ Only got ${ideas.length} ideas, generating ${requestedCount - ideas.length} more...`);
      const additionalIdeas = generateGuaranteedIdeas(fourPsData, ideas.length, requestedCount - ideas.length);
      ideas.push(...additionalIdeas);
    }

    return ideas.slice(0, requestedCount);

  } catch (error) {
    console.error('Groq API Error:', error.message);
    console.log('🔄 Using guaranteed fallback ideas...');
    return generateGuaranteedIdeas(fourPsData, 0, requestedCount);
  }
}

// Enhanced Customer Analysis with Groq AI
async function generateCustomerAnalysis(businessIdea, targetMarket) {
  try {
    if (!process.env.GROQ_API_KEY) {
      throw new Error('Groq API key not configured');
    }

    const prompt = `Analyze target customers for this Sri Lankan business:

BUSINESS: ${businessIdea}
TARGET MARKET: ${targetMarket}

Provide detailed analysis in this EXACT format:

DEMOGRAPHICS:
Age: [specific age range]
Income: [monthly income in LKR]
Location: [specific Sri Lankan cities/areas]
Education: [education level]
Gender: [primary gender or mixed]

PSYCHOGRAPHICS:
Interests: [comma-separated list of 4 interests]
Values: [comma-separated list of 4 values]
Lifestyle: [one sentence description]

PAIN_POINTS:
1. [specific pain point]
2. [specific pain point]  
3. [specific pain point]
4. [specific pain point]

BUYING_BEHAVIOR:
Decision_Factors: [comma-separated list of 4 factors]
Purchase_Frequency: [frequency description]
Preferred_Channels: [comma-separated list of 3 channels]
Budget_Range: [LKR amount range]

MARKET_SIZE:
Total_Market: [description with numbers]
Serviceable_Market: [description with numbers]
Market_Growth: [percentage annually]

AVATAR_1:
Name: [realistic Sri Lankan name]
Age: [specific age]
Job: [specific job title]
Income: [monthly LKR amount]
Location: [specific city/area in Sri Lanka]
Background: [2-3 sentence background story]
Goals: [primary business goal]
Challenges: [main challenge this business solves]

AVATAR_2:
Name: [different realistic Sri Lankan name]
Age: [different age]
Job: [different job title]
Income: [different monthly LKR amount]
Location: [different city/area in Sri Lanka]
Background: [2-3 sentence background story]
Goals: [primary business goal]
Challenges: [main challenge this business solves]

LOCATIONS:
Primary: [main Sri Lankan city/region with reasoning]
Secondary: [secondary city/region with reasoning]
Tertiary: [third city/region with reasoning]

Focus on realistic Sri Lankan market conditions and actual locations.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages: [
          {
            role: "system",
            content: "You are a market research expert specializing in Sri Lankan consumer behavior. Provide detailed, realistic customer analysis."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2000,
        top_p: 0.9
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    const generatedText = data.choices[0]?.message?.content;

    if (!generatedText) {
      throw new Error('No content received from Groq API');
    }

    return parseCustomerAnalysis(generatedText);

  } catch (error) {
    console.error('Customer Analysis Groq Error:', error.message);
    return generateFallbackCustomerAnalysis(businessIdea, targetMarket);
  }
}

// Enhanced Competitor Analysis with Groq AI
async function generateCompetitorAnalysis(businessIdea, industry) {
  try {
    if (!process.env.GROQ_API_KEY) {
      throw new Error('Groq API key not configured');
    }

    const prompt = `Analyze competitors for this Sri Lankan business:

BUSINESS: ${businessIdea}
INDUSTRY: ${industry}

Provide realistic competitor analysis in this EXACT format:

DIRECT_COMPETITOR_1:
Name: [Real or realistic company name in Sri Lanka]
Description: [What they do]
Market_Share: [percentage]
Pricing: [pricing model]
Strengths: [strength 1]|[strength 2]|[strength 3]
Weaknesses: [weakness 1]|[weakness 2]|[weakness 3]

DIRECT_COMPETITOR_2:
Name: [Different real/realistic Sri Lankan company]
Description: [What they do]
Market_Share: [percentage]
Pricing: [pricing model]
Strengths: [strength 1]|[strength 2]|[strength 3]
Weaknesses: [weakness 1]|[weakness 2]|[weakness 3]

DIRECT_COMPETITOR_3:
Name: [Third real/realistic Sri Lankan company]
Description: [What they do]
Market_Share: [percentage]
Pricing: [pricing model]
Strengths: [strength 1]|[strength 2]|[strength 3]
Weaknesses: [weakness 1]|[weakness 2]|[weakness 3]

INDIRECT_COMPETITOR_1:
Name: [Real alternative solution/company]
Description: [How they indirectly compete]
Impact: [High/Medium/Low impact level]

INDIRECT_COMPETITOR_2:
Name: [Different real alternative solution/company]
Description: [How they indirectly compete]
Impact: [High/Medium/Low impact level]

COMPETITIVE_ADVANTAGES:
1. [How your business beats competitor weaknesses]
2. [Unique advantage you offer]
3. [Market gap you fill]
4. [Better solution you provide]

MARKET_GAPS:
1. [Gap competitor 1 has that you can fill]
2. [Gap competitor 2 has that you can fill]
3. [Gap competitor 3 has that you can fill]
4. [Overall market need not being met]

RECOMMENDATIONS:
1. [Strategy to exploit competitor weakness 1]
2. [Strategy to exploit competitor weakness 2]
3. [Differentiation strategy]
4. [Market positioning advice]

Focus on real companies in Sri Lanka and genuine competitive advantages.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages: [
          {
            role: "system",
            content: "You are a competitive analysis expert focusing on Sri Lankan market. Provide realistic competitor insights and strategic advantages."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2500,
        top_p: 0.9
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    const generatedText = data.choices[0]?.message?.content;

    if (!generatedText) {
      throw new Error('No content received from Groq API');
    }

    return parseCompetitorAnalysis(generatedText);

  } catch (error) {
    console.error('Competitor Analysis Groq Error:', error.message);
    return generateFallbackCompetitorAnalysis(businessIdea, industry);
  }
}

// Enhanced Market Analysis with Groq AI  
async function generateMarketAnalysis(businessIdea, industry, targetMarket) {
  try {
    if (!process.env.GROQ_API_KEY) {
      throw new Error('Groq API key not configured');
    }

    const prompt = `Analyze the market for this Sri Lankan business:

BUSINESS: ${businessIdea}
INDUSTRY: ${industry}
TARGET MARKET: ${targetMarket}

Provide comprehensive market analysis in this EXACT format:

MARKET_SIZE:
Total_Market: [LKR amount and description for Sri Lanka]
Serviceable_Market: [LKR amount and description]
Target_Market: [LKR amount and description]
Growth_Rate: [percentage annually with reasoning]

MARKET_TRENDS:
1. [Current trend affecting this industry in Sri Lanka]
2. [Technology trend impacting the market]
3. [Consumer behavior trend]
4. [Economic trend affecting purchasing]

OPPORTUNITIES:
1. [Specific market opportunity]
2. [Technology opportunity]
3. [Gap in current market]
4. [Emerging customer need]

THREATS:
1. [Economic threat]
2. [Competitive threat]
3. [Technology disruption threat]
4. [Regulatory or policy threat]

BARRIERS:
1. [Entry barrier for new businesses]
2. [Financial barrier]
3. [Skill/knowledge barrier]
4. [Market access barrier]

VALIDATION:
Demand_Indicators: [indicator 1]|[indicator 2]|[indicator 3]
Competitor_Success: [evidence of market viability]
Customer_Feedback: [market reception indicators]
Industry_Reports: [supporting market data]

RECOMMENDATIONS:
1. [Market entry strategy]
2. [Positioning recommendation]
3. [Growth strategy]
4. [Risk mitigation advice]

Focus on Sri Lankan market realities and specific data where possible.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages: [
          {
            role: "system",
            content: "You are a market analysis expert specializing in Sri Lankan business environment. Provide realistic market insights and strategic recommendations."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2500,
        top_p: 0.9
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    const generatedText = data.choices[0]?.message?.content;

    if (!generatedText) {
      throw new Error('No content received from Groq API');
    }

    return parseMarketAnalysis(generatedText);

  } catch (error) {
    console.error('Market Analysis Groq Error:', error.message);
    return generateFallbackMarketAnalysis(businessIdea, industry, targetMarket);
  }
}

// Parse functions for the enhanced AI responses
function parseCustomerAnalysis(content) {
  const analysis = {};
  
  // Parse Demographics
  const demographics = {};
  demographics.ageRange = extractValue(content, 'Age') || '25-45 years';
  demographics.income = extractValue(content, 'Income') || 'LKR 50,000 - 150,000/month';
  demographics.location = extractValue(content, 'Location') || 'Urban areas in Sri Lanka';
  demographics.education = extractValue(content, 'Education') || 'University graduates';
  demographics.gender = extractValue(content, 'Gender') || 'Mixed';
  analysis.primaryDemographics = demographics;

  // Parse Psychographics
  analysis.psychographics = {
    interests: extractValue(content, 'Interests')?.split(',').map(s => s.trim()) || ['Technology', 'Convenience', 'Quality', 'Innovation'],
    values: extractValue(content, 'Values')?.split(',').map(s => s.trim()) || ['Reliability', 'Innovation', 'Value for money', 'Customer service'],
    lifestyle: extractValue(content, 'Lifestyle') || 'Busy professionals who value efficiency and quality'
  };

  // Parse Pain Points
  analysis.painPoints = [];
  for (let i = 1; i <= 4; i++) {
    const painPoint = extractNumberedValue(content, 'PAIN_POINTS', i);
    if (painPoint) analysis.painPoints.push(painPoint);
  }
  if (analysis.painPoints.length === 0) {
    analysis.painPoints = [
      'Limited time for traditional solutions',
      'Difficulty finding reliable providers',
      'High prices for quality services',
      'Poor customer service experience'
    ];
  }

  // Parse Buying Behavior
  analysis.buyingBehavior = {
    decisionFactors: extractValue(content, 'Decision_Factors')?.split(',').map(s => s.trim()) || ['Price', 'Quality', 'Convenience', 'Reviews'],
    purchaseFrequency: extractValue(content, 'Purchase_Frequency') || 'Monthly to quarterly',
    preferredChannels: extractValue(content, 'Preferred_Channels')?.split(',').map(s => s.trim()) || ['Online platforms', 'Social media', 'Word of mouth'],
    budgetRange: extractValue(content, 'Budget_Range') || 'LKR 5,000 - 25,000 per purchase'
  };

  // Parse Market Size
  analysis.marketSize = {
    totalMarket: extractValue(content, 'Total_Market') || 'Approximately 50,000 potential customers in Sri Lanka',
    serviceableMarket: extractValue(content, 'Serviceable_Market') || '15,000 - 20,000 direct target customers',
    marketGrowth: extractValue(content, 'Market_Growth') || '8-12% annually'
  };

  // Parse Customer Avatars
  analysis.customerAvatars = [];
  
  // Avatar 1
  const avatar1 = {
    name: extractValue(content, 'AVATAR_1.*?Name') || 'Priya Perera',
    age: extractValue(content, 'AVATAR_1.*?Age') || '32',
    job: extractValue(content, 'AVATAR_1.*?Job') || 'Marketing Manager',
    income: extractValue(content, 'AVATAR_1.*?Income') || 'LKR 85,000',
    location: extractValue(content, 'AVATAR_1.*?Location') || 'Colombo',
    background: extractValue(content, 'AVATAR_1.*?Background') || 'Busy professional living in Colombo with limited time for personal tasks.',
    goals: extractValue(content, 'AVATAR_1.*?Goals') || 'Save time and improve efficiency',
    challenges: extractValue(content, 'AVATAR_1.*?Challenges') || 'Finding reliable services that fit her schedule'
  };
  analysis.customerAvatars.push(avatar1);

  // Avatar 2  
  const avatar2 = {
    name: extractValue(content, 'AVATAR_2.*?Name') || 'Rajesh Silva',
    age: extractValue(content, 'AVATAR_2.*?Age') || '28',
    job: extractValue(content, 'AVATAR_2.*?Job') || 'Software Developer',
    income: extractValue(content, 'AVATAR_2.*?Income') || 'LKR 120,000',
    location: extractValue(content, 'AVATAR_2.*?Location') || 'Kandy',
    background: extractValue(content, 'AVATAR_2.*?Background') || 'Tech-savvy professional who values quality and convenience.',
    goals: extractValue(content, 'AVATAR_2.*?Goals') || 'Access premium services conveniently',
    challenges: extractValue(content, 'AVATAR_2.*?Challenges') || 'Limited quality options in his area'
  };
  analysis.customerAvatars.push(avatar2);

  // Parse Target Locations
  analysis.targetLocations = {
    primary: extractValue(content, 'Primary') || 'Colombo - highest concentration of target demographic',
    secondary: extractValue(content, 'Secondary') || 'Kandy - growing professional population',
    tertiary: extractValue(content, 'Tertiary') || 'Galle - emerging market with potential'
  };

  return analysis;
}

function parseCompetitorAnalysis(content) {
  const analysis = {};
  
  // Parse Direct Competitors
  analysis.directCompetitors = [];
  for (let i = 1; i <= 3; i++) {
    const competitor = {
      name: extractSectionValue(content, `DIRECT_COMPETITOR_${i}`, 'Name') || `Competitor ${i}`,
      description: extractSectionValue(content, `DIRECT_COMPETITOR_${i}`, 'Description') || 'Market player',
      marketShare: extractSectionValue(content, `DIRECT_COMPETITOR_${i}`, 'Market_Share') || '15-20%',
      pricing: extractSectionValue(content, `DIRECT_COMPETITOR_${i}`, 'Pricing') || 'Competitive pricing',
      strengths: extractSectionValue(content, `DIRECT_COMPETITOR_${i}`, 'Strengths')?.split('|') || ['Established brand', 'Good service', 'Market presence'],
      weaknesses: extractSectionValue(content, `DIRECT_COMPETITOR_${i}`, 'Weaknesses')?.split('|') || ['High prices', 'Poor support', 'Limited innovation']
    };
    analysis.directCompetitors.push(competitor);
  }

  // Parse Indirect Competitors
  analysis.indirectCompetitors = [];
  for (let i = 1; i <= 2; i++) {
    const competitor = {
      name: extractSectionValue(content, `INDIRECT_COMPETITOR_${i}`, 'Name') || `Alternative ${i}`,
      description: extractSectionValue(content, `INDIRECT_COMPETITOR_${i}`, 'Description') || 'Alternative solution',
      impact: extractSectionValue(content, `INDIRECT_COMPETITOR_${i}`, 'Impact') || 'Medium'
    };
    analysis.indirectCompetitors.push(competitor);
  }

  // Parse Competitive Advantages
  analysis.competitiveAdvantages = [];
  for (let i = 1; i <= 4; i++) {
    const advantage = extractNumberedValue(content, 'COMPETITIVE_ADVANTAGES', i);
    if (advantage) analysis.competitiveAdvantages.push(advantage);
  }
  if (analysis.competitiveAdvantages.length === 0) {
    analysis.competitiveAdvantages = [
      'Superior customer experience',
      'Modern technology approach',
      'Competitive pricing with quality',
      'Innovative solution to market gaps'
    ];
  }

  // Parse Market Gaps
  analysis.marketGaps = [];
  for (let i = 1; i <= 4; i++) {
    const gap = extractNumberedValue(content, 'MARKET_GAPS', i);
    if (gap) analysis.marketGaps.push(gap);
  }
  if (analysis.marketGaps.length === 0) {
    analysis.marketGaps = [
      'Lack of personalized solutions',
      'Poor digital experience',
      'High prices for quality services',
      'Limited customer support'
    ];
  }

  // Parse Recommendations
  analysis.recommendations = [];
  for (let i = 1; i <= 4; i++) {
    const rec = extractNumberedValue(content, 'RECOMMENDATIONS', i);
    if (rec) analysis.recommendations.push(rec);
  }
  if (analysis.recommendations.length === 0) {
    analysis.recommendations = [
      'Focus on superior customer experience',
      'Leverage technology for competitive advantage',
      'Build strong brand presence',
      'Offer competitive pricing with value'
    ];
  }

  return analysis;
}

function parseMarketAnalysis(content) {
  const analysis = {};
  
  // Parse Market Size
  analysis.marketSize = {
    totalMarket: extractValue(content, 'Total_Market') || 'LKR 500 million annually in Sri Lanka',
    serviceableMarket: extractValue(content, 'Serviceable_Market') || 'LKR 150 million accessible market',
    targetMarket: extractValue(content, 'Target_Market') || 'LKR 50 million direct target segment',
    growthRate: extractValue(content, 'Growth_Rate') || '8-12% annually'
  };

  // Parse Market Trends
  analysis.marketTrends = [];
  for (let i = 1; i <= 4; i++) {
    const trend = extractNumberedValue(content, 'MARKET_TRENDS', i);
    if (trend) analysis.marketTrends.push(trend);
  }
  if (analysis.marketTrends.length === 0) {
    analysis.marketTrends = [
      'Increasing digital adoption',
      'Growing demand for convenience',
      'Rising middle class purchasing power',
      'Shift towards online services'
    ];
  }

  // Parse Opportunities
  analysis.opportunities = [];
  for (let i = 1; i <= 4; i++) {
    const opp = extractNumberedValue(content, 'OPPORTUNITIES', i);
    if (opp) analysis.opportunities.push(opp);
  }
  if (analysis.opportunities.length === 0) {
    analysis.opportunities = [
      'Underserved market segments',
      'Technology adoption gap',
      'Demand for personalized solutions',
      'Growing middle class market'
    ];
  }

  // Parse Threats
  analysis.threats = [];
  for (let i = 1; i <= 4; i++) {
    const threat = extractNumberedValue(content, 'THREATS', i);
    if (threat) analysis.threats.push(threat);
  }
  if (analysis.threats.length === 0) {
    analysis.threats = [
      'Economic uncertainty',
      'Increasing competition',
      'Regulatory changes',
      'Technology disruption'
    ];
  }

  // Parse Barriers
  analysis.barriers = [];
  for (let i = 1; i <= 4; i++) {
    const barrier = extractNumberedValue(content, 'BARRIERS', i);
    if (barrier) analysis.barriers.push(barrier);
  }
  if (analysis.barriers.length === 0) {
    analysis.barriers = [
      'Initial customer acquisition costs',
      'Building brand trust',
      'Access to funding',
      'Talent acquisition'
    ];
  }

  // Parse Validation
  analysis.marketValidation = {
    demandIndicators: extractValue(content, 'Demand_Indicators')?.split('|') || ['Google search trends', 'Social media discussions', 'Market research'],
    competitorSuccess: extractValue(content, 'Competitor_Success') || 'Existing players showing steady growth',
    customerFeedback: extractValue(content, 'Customer_Feedback') || 'Positive response to market need',
    industryReports: extractValue(content, 'Industry_Reports') || 'Market research confirms growth potential'
  };

  // Parse Recommendations
  analysis.recommendations = [];
  for (let i = 1; i <= 4; i++) {
    const rec = extractNumberedValue(content, 'RECOMMENDATIONS', i);
    if (rec) analysis.recommendations.push(rec);
  }
  if (analysis.recommendations.length === 0) {
    analysis.recommendations = [
      'Start with focused niche market',
      'Build strong online presence',
      'Focus on customer experience',
      'Plan for gradual expansion'
    ];
  }

  return analysis;
}

// Helper functions for parsing
function extractSectionValue(text, section, field) {
  const sectionPattern = new RegExp(`${section}:[\\s\\S]*?${field}:\\s*([^\\n]+)`, 'i');
  const match = text.match(sectionPattern);
  return match ? match[1].trim() : null;
}

function extractNumberedValue(text, section, number) {
  const pattern = new RegExp(`${section}:[\\s\\S]*?${number}\\.\\s*([^\\n]+)`, 'i');
  const match = text.match(pattern);
  return match ? match[1].trim() : null;
}

// Fallback functions for when AI fails
function generateFallbackCustomerAnalysis(businessIdea, targetMarket) {
  return {
    primaryDemographics: {
      ageRange: "25-45 years",
      income: "LKR 50,000 - 150,000/month",
      location: "Urban areas in Sri Lanka",
      education: "University graduates",
      gender: "Mixed"
    },
    psychographics: {
      interests: ["Technology", "Convenience", "Quality products", "Innovation"],
      values: ["Reliability", "Value for money", "Customer service", "Efficiency"],
      lifestyle: "Busy professionals who value quality and convenience"
    },
    painPoints: [
      "Limited time for traditional solutions",
      "Difficulty finding reliable service providers",
      "High prices for quality products/services",
      "Poor customer service experience"
    ],
    buyingBehavior: {
      decisionFactors: ["Price", "Quality", "Convenience", "Reviews"],
      purchaseFrequency: "Monthly to quarterly",
      preferredChannels: ["Online platforms", "Social media", "Word of mouth"],
      budgetRange: "LKR 5,000 - 25,000 per purchase"
    },
    marketSize: {
      totalMarket: "Approximately 50,000 potential customers in Sri Lanka",
      serviceableMarket: "15,000 - 20,000 direct target customers",
      marketGrowth: "8-12% annually"
    },
    customerAvatars: [
      {
        name: "Priya Perera",
        age: "32",
        job: "Marketing Manager",
        income: "LKR 85,000",
        location: "Colombo",
        background: "Busy professional living in Colombo with limited time for personal tasks. She values efficiency and quality.",
        goals: "Save time while maintaining high standards",
        challenges: "Finding reliable services that fit her busy schedule"
      },
      {
        name: "Rajesh Silva", 
        age: "28",
        job: "Software Developer",
        income: "LKR 120,000",
        location: "Kandy",
        background: "Tech-savvy professional who appreciates innovation and convenience. He's willing to pay for quality.",
        goals: "Access premium services conveniently",
        challenges: "Limited quality options in his area"
      }
    ],
    targetLocations: {
      primary: "Colombo - highest concentration of target demographic with strong purchasing power",
      secondary: "Kandy - growing professional population with increasing demand",
      tertiary: "Galle - emerging market with development potential"
    }
  };
}

function generateFallbackCompetitorAnalysis(businessIdea, industry) {
  return {
    directCompetitors: [
      {
        name: "Market Leader Ltd",
        description: "Established player in the Sri Lankan market",
        marketShare: "25-30%",
        pricing: "Premium pricing model",
        strengths: ["Brand recognition", "Large customer base", "Financial resources"],
        weaknesses: ["High prices", "Poor customer service", "Slow innovation"]
      },
      {
        name: "Growing Competitor Co",
        description: "Emerging company with modern approach",
        marketShare: "15-20%",
        pricing: "Competitive pricing",
        strengths: ["Good online presence", "Competitive pricing", "Fast service"],
        weaknesses: ["Limited resources", "Small team", "New to market"]
      },
      {
        name: "Traditional Provider",
        description: "Long-established traditional service provider",
        marketShare: "10-15%",
        pricing: "Value pricing",
        strengths: ["Experience", "Local knowledge", "Established network"],
        weaknesses: ["Outdated methods", "Poor technology", "Limited scalability"]
      }
    ],
    indirectCompetitors: [
      {
        name: "DIY Solutions",
        description: "Customers solving the problem themselves",
        impact: "Medium - many still prefer self-service"
      },
      {
        name: "International Alternatives",
        description: "Global companies offering similar solutions",
        impact: "Low - limited local presence"
      }
    ],
    competitiveAdvantages: [
      "Modern technology and user experience",
      "Personalized approach to customer needs",
      "Competitive pricing with high quality service",
      "Strong focus on customer satisfaction"
    ],
    marketGaps: [
      "Lack of personalized solutions in current market",
      "Poor digital experience from existing providers",
      "High prices for quality services",
      "Limited customer support and follow-up"
    ],
    recommendations: [
      "Focus on superior customer experience to differentiate",
      "Leverage technology for competitive advantage",
      "Build strong brand presence through digital marketing",
      "Offer competitive pricing with value-added services"
    ]
  };
}

function generateFallbackMarketAnalysis(businessIdea, industry, targetMarket) {
  return {
    marketSize: {
      totalMarket: "LKR 500 million annually in Sri Lanka",
      serviceableMarket: "LKR 150 million accessible market segment",
      targetMarket: "LKR 50 million direct target market",
      growthRate: "8-12% annually"
    },
    marketTrends: [
      "Increasing demand for digital solutions",
      "Growing preference for convenience and efficiency",
      "Rising disposable income in urban areas",
      "Shift towards online and mobile-first services"
    ],
    opportunities: [
      "Underserved market segments in tier-2 cities",
      "Technology adoption gap creates opportunity",
      "Demand for personalized solutions",
      "Growing middle class with purchasing power"
    ],
    threats: [
      "Economic uncertainty affecting consumer spending",
      "Increasing competition from new entrants",
      "Potential regulatory changes",
      "Technology disruption from global players"
    ],
    barriers: [
      "Initial customer acquisition and trust building",
      "Building brand recognition in competitive market",
      "Access to funding for scaling operations",
      "Talent acquisition and retention challenges"
    ],
    marketValidation: {
      demandIndicators: ["Google search trends", "Social media discussions", "Customer survey responses"],
      competitorSuccess: "Existing players in market showing steady growth indicates demand",
      customerFeedback: "Initial concept testing shows positive customer response",
      industryReports: "Market research reports confirm growth potential in sector"
    },
    recommendations: [
      "Start with focused niche market to establish presence",
      "Build strong online presence and digital brand",
      "Focus on exceptional customer experience and retention",
      "Plan for gradual market expansion as resources allow"
    ]
  };
}

// Parse the simpler format (existing function, enhanced)
function parseSimpleFormat(content, expectedCount) {
  const ideas = [];
  
  for (let i = 1; i <= expectedCount; i++) {
    const ideaPattern = new RegExp(`IDEA ${i}([\\s\\S]*?)(?=IDEA ${i + 1}|$)`, 'i');
    const match = content.match(ideaPattern);
    
    if (match) {
      const ideaBlock = match[1];
      const idea = {
        id: i,
        name: extractValue(ideaBlock, 'Name') || `Business Idea ${i}`,
        title: extractValue(ideaBlock, 'Name') || `Business Idea ${i}`,
        description: extractValue(ideaBlock, 'Description') || 'Innovative business opportunity',
        targetMarket: extractValue(ideaBlock, 'Target') || 'Local customers',
        whyItFits: extractValue(ideaBlock, 'Why') || 'Matches your profile',
        estimatedCost: extractValue(ideaBlock, 'Cost') || `LKR ${50000 + (i * 25000)}`,
        startupCost: extractValue(ideaBlock, 'Cost') || `LKR ${50000 + (i * 25000)}`,
        firstSteps: extractValue(ideaBlock, 'Steps') || 'Research and plan your business'
      };
      
      ideas.push(idea);
      console.log(`✅ Parsed IDEA ${i}: ${idea.name}`);
    } else {
      console.log(`⚠️ Could not find IDEA ${i} in response`);
    }
  }
  
  return ideas;
}

// Extract value after field name (existing function)
function extractValue(text, fieldName) {
  const pattern = new RegExp(`${fieldName}:\\s*([^\\n]+)`, 'i');
  const match = text.match(pattern);
  return match ? match[1].trim() : null;
}

// Generate guaranteed ideas based on 4Ps - ENHANCED (existing function, updated)
function generateGuaranteedIdeas(fourPsData, startIndex = 0, count = 10) {
  const templates = [
    {
      name: `${fourPsData.profession || 'Professional'} Consulting Service`,
      description: 'Provide expert consulting services based on your professional experience and solve industry problems.',
      targetMarket: 'Small businesses and individuals needing professional guidance in your field',
      whyItFits: 'Leverages your professional expertise and people already ask you for help in this area.',
      cost: 'LKR 75000'
    },
    {
      name: 'Online Skills Training Platform',
      description: 'Create and sell online courses teaching others your professional skills and knowledge.',
      targetMarket: 'Students, professionals, and career changers wanting to learn your expertise',
      whyItFits: 'You have valuable knowledge others want to learn and you enjoy sharing expertise.',
      cost: 'LKR 50000'
    },
    {
      name: `${fourPsData.pain ? fourPsData.pain.split(' ').slice(0,2).join(' ') : 'Daily Problem'} Solution Service`,
      description: 'Create solutions for the specific problems that frustrate you and others daily.',
      targetMarket: 'People experiencing the same frustrations and challenges you face',
      whyItFits: 'You understand these problems personally and are passionate about solving them.',
      cost: 'LKR 100000'
    },
    {
      name: 'Community Helper Service',
      description: 'Formalize the services people regularly ask you to provide into a proper business.',
      targetMarket: 'Neighbors, friends, and local community members who trust your expertise',
      whyItFits: 'People already trust you and consistently ask for your help in this specific area.',
      cost: 'LKR 60000'
    },
    {
      name: 'Digital Solutions Provider',
      description: 'Create digital tools, apps, or online solutions for common business or personal problems.',
      targetMarket: 'Small businesses and individuals needing digital transformation',
      whyItFits: 'Combines your technical skills with your passion for solving problems efficiently.',
      cost: 'LKR 120000'
    },
    {
      name: `${fourPsData.profession || 'Professional'} Marketplace Platform`,
      description: 'Connect service providers in your field with customers who need those specific services.',
      targetMarket: 'Service providers and customers in your professional niche',
      whyItFits: 'You understand both sides of the market from your professional experience.',
      cost: 'LKR 80000'
    },
    {
      name: 'Educational Content Business',
      description: 'Create and monetize educational content, tutorials, and guides around your expertise.',
      targetMarket: 'Students, professionals, and lifelong learners seeking knowledge in your field',
      whyItFits: 'You have specialized knowledge others want to learn and value.',
      cost: 'LKR 40000'
    },
    {
      name: 'Local Service Enhancement',
      description: 'Improve existing local services with your unique approach, technology, or methodology.',
      targetMarket: 'Customers frustrated with current service providers in your area',
      whyItFits: 'You see clear problems in current services and know exactly how to fix them.',
      cost: 'LKR 150000'
    },
    {
      name: `${fourPsData.passion ? fourPsData.passion.split(' ').slice(0,2).join(' ') : 'Passion'}-Based Product Business`,
      description: 'Create and sell products directly related to your passion and interests.',
      targetMarket: 'People who share your interests and would value quality products in this area',
      whyItFits: 'Your genuine passion will drive product quality and authentic customer connections.',
      cost: 'LKR 90000'
    },
    {
      name: 'Community Innovation Hub',
      description: 'Help others in your community solve problems using your unique combination of skills.',
      targetMarket: 'Local businesses, organizations, and individuals needing innovative solutions',
      whyItFits: 'Combines your expertise with your passion for community improvement and helping others.',
      cost: 'LKR 200000'
    }
  ];

  return templates.slice(0, count).map((template, index) => ({
    id: startIndex + index + 1,
    name: template.name,
    title: template.name,
    description: template.description,
    targetMarket: template.targetMarket,
    whyItFits: template.whyItFits,
    estimatedCost: template.cost,
    startupCost: template.cost,
    firstSteps: 'Research market demand and create a detailed business plan'
  }));
}

// ==================== UTILITY FUNCTIONS FOR DATABASE ====================

const validateUserExists = (userId) => {
  return new Promise((resolve, reject) => {
    const query = 'SELECT id FROM users WHERE id = ?';
    db.get(query, [userId], (err, user) => {
      if (err) {
        console.error('❌ Error validating user:', err);
        reject(new Error('Database error during user validation'));
        return;
      }
      
      if (!user) {
        console.error(`❌ User not found: ${userId}`);
        reject(new Error(`User with ID ${userId} not found`));
        return;
      }
      
      console.log(`✅ User validated: ${userId}`);
      resolve(user);
    });
  });
};

// ==================== API ROUTES ====================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Skill2Startup API is running',
    timestamp: new Date().toISOString(),
    database: 'Connected',
    aiProvider: 'Groq (Llama3)'
  });
});

// ==================== DEBUG ENDPOINTS ====================

app.get('/api/debug/database', (req, res) => {
  const checks = {
    database: 'Unknown',
    tables: [],
    users: 0,
    foreignKeys: 'Unknown',
    aiProvider: 'Groq'
  };

  db.get('SELECT 1 as test', (err, result) => {
    if (err) {
      checks.database = 'Error: ' + err.message;
      return res.json(checks);
    }
    
    checks.database = 'Connected';

    db.all(`SELECT name FROM sqlite_master WHERE type='table'`, (err, tables) => {
      if (!err) {
        checks.tables = tables.map(t => t.name);
      }

      db.get('SELECT COUNT(*) as count FROM users', (err, result) => {
        if (!err) {
          checks.users = result.count;
        }

        db.get('PRAGMA foreign_keys', (err, result) => {
          if (!err) {
            checks.foreignKeys = result.foreign_keys ? 'ENABLED' : 'DISABLED';
          }

          res.json(checks);
        });
      });
    });
  });
});

app.get('/api/debug/user/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);
  
  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const userQuery = 'SELECT * FROM users WHERE id = ?';
  db.get(userQuery, [userId], (err, user) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!user) {
      db.all('SELECT id, name, email FROM users', (err, allUsers) => {
        return res.json({ 
          exists: false, 
          message: 'User not found',
          availableUsers: allUsers || []
        });
      });
      return;
    }

    db.all('SELECT id, name, email FROM users', (err, allUsers) => {
      res.json({
        exists: true,
        user: user,
        availableUsers: allUsers || []
      });
    });
  });
});

app.post('/api/debug/create-test-user', (req, res) => {
  const query = 'INSERT OR REPLACE INTO users (id, name, email) VALUES (?, ?, ?)';
  db.run(query, [999, 'Test User', 'test@example.com'], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ 
      message: 'Test user created',
      user: { id: 999, name: 'Test User', email: 'test@example.com' }
    });
  });
});

// ==================== USER AUTHENTICATION ====================

app.post('/api/auth/register', (req, res) => {
  const { name, email } = req.body;

  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }

  if (name.trim().length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address' });
  }

  const query = 'INSERT INTO users (name, email) VALUES (?, ?)';
  db.run(query, [name.trim(), email.trim().toLowerCase()], function(err) {
    if (err) {
      if (err.message.includes('UNIQUE constraint failed')) {
        return res.status(400).json({ error: 'Email already exists. Please use a different email.' });
      }
      console.error('Registration error:', err);
      return res.status(500).json({ error: 'Failed to create user account' });
    }

    const user = {
      id: this.lastID,
      name: name.trim(),
      email: email.trim().toLowerCase()
    };

    console.log(`✅ New user registered: ${user.email} (ID: ${user.id})`);
    res.status(201).json({
      message: 'User created successfully',
      user
    });
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const query = 'SELECT * FROM users WHERE email = ?';
  db.get(query, [email.trim().toLowerCase()], (err, user) => {
    if (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(401).json({ error: 'User not found. Please register first.' });
    }

    console.log(`✅ User logged in: ${user.email} (ID: ${user.id})`);
    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });
  });
});

// ==================== USER PROFILE ====================

app.get('/api/user/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const userQuery = 'SELECT * FROM users WHERE id = ?';
  db.get(userQuery, [userId], (err, user) => {
    if (err) {
      console.error('User fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const freedomQuery = 'SELECT * FROM freedom_calculations WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
    db.get(freedomQuery, [userId], (err, freedomData) => {
      if (err) {
        console.error('Freedom data fetch error:', err);
      }
      
      const ideasQuery = 'SELECT * FROM business_ideas WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
      db.get(ideasQuery, [userId], (err, ideasData) => {
        if (err) {
          console.error('Ideas data fetch error:', err);
        }
        
        const userData = {
          id: user.id,
          name: user.name,
          email: user.email,
          freedomNumber: freedomData ? freedomData.freedom_number : null,
          monthlyIncome: freedomData ? freedomData.monthly_income : null,
          hasBusinessIdeas: ideasData ? true : false,
          createdAt: user.created_at
        };

        res.json({ user: userData });
      });
    });
  });
});

// ==================== FREEDOM NUMBER CALCULATOR ====================

app.post('/api/freedom/calculate', (req, res) => {
  const { userId, food, utilities, transport, medical, internet, clothing, other, monthlyIncome } = req.body;

  if (!userId || food === undefined || utilities === undefined || transport === undefined || 
      medical === undefined || internet === undefined || clothing === undefined || 
      other === undefined || monthlyIncome === undefined) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const expenses = [food, utilities, transport, medical, internet, clothing, other, monthlyIncome];
  if (expenses.some(exp => isNaN(exp) || exp < 0)) {
    return res.status(400).json({ error: 'All values must be valid positive numbers' });
  }

  const totalExpenses = food + utilities + transport + medical + internet + clothing + other;
  const freedomBuffer = totalExpenses * 0.5;
  const freedomNumber = totalExpenses + freedomBuffer;
  const incomeGap = freedomNumber - monthlyIncome;

  const query = `
    INSERT INTO freedom_calculations 
    (user_id, monthly_income, food, utilities, transport, medical, internet, clothing, other, total_expenses, freedom_number)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(query, [userId, monthlyIncome, food, utilities, transport, medical, internet, clothing, other, totalExpenses, freedomNumber], 
    function(err) {
      if (err) {
        console.error('Freedom calculation save error:', err);
        return res.status(500).json({ error: 'Failed to save calculation' });
      }

      console.log(`✅ Freedom number calculated for user ${userId}: LKR ${freedomNumber.toLocaleString()}`);
      res.json({
        id: this.lastID,
        totalExpenses: Math.round(totalExpenses),
        freedomNumber: Math.round(freedomNumber),
        monthlyIncome: Math.round(monthlyIncome),
        incomeGap: Math.round(incomeGap),
        message: incomeGap > 0 
          ? `You need LKR ${Math.round(incomeGap).toLocaleString()} more per month to achieve financial freedom`
          : 'Congratulations! You\'ve achieved your freedom number'
      });
    });
});

app.get('/api/freedom/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const query = 'SELECT * FROM freedom_calculations WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
  db.get(query, [userId], (err, data) => {
    if (err) {
      console.error('Freedom data fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json({ freedomNumber: null, monthlyIncome: null, expenses: null });
    }

    res.json({
      freedomNumber: data.freedom_number,
      monthlyIncome: data.monthly_income,
      totalExpenses: data.total_expenses,
      incomeGap: data.freedom_number - data.monthly_income,
      expenses: {
        food: data.food,
        utilities: data.utilities,
        transport: data.transport,
        medical: data.medical,
        internet: data.internet,
        clothing: data.clothing,
        other: data.other
      }
    });
  });
});

// ==================== BUSINESS SIMULATORS ====================

app.get('/api/simulator/foundations', (req, res) => {
  const foundations = [
    {
      id: 1,
      title: "What is a Business?",
      content: "A business is a solution to someone's problem that they're willing to pay for. It's not just about making money - it's about creating value for others. Every successful business starts by identifying a real need and finding a way to fulfill it better, faster, or cheaper than existing alternatives.",
      example: "Uber solved the problem of unreliable transportation. People pay for convenience, safety, and the ability to track their ride in real-time. They didn't just create another taxi service - they created a better experience."
    },
    {
      id: 2,
      title: "Revenue vs Cost vs Profit",
      content: "Revenue is money coming in from sales, costs are money going out for expenses. Profit = Revenue - Costs. The goal is sustainable profit over time, not just making money once. Understanding this equation is fundamental to any business success.",
      example: "If you sell 100 items at LKR 1,000 each (Revenue: LKR 100,000) and your costs are LKR 60,000 (materials, rent, salary), your profit is LKR 40,000. This 40% profit margin is quite healthy for most businesses."
    },
    {
      id: 3,
      title: "Product vs Service Business Models",
      content: "Products are physical or digital things you create once and sell many times. Services are ongoing help you provide to customers. Both can be profitable, and many successful businesses combine both models to maximize revenue streams.",
      example: "Apple sells products (iPhone, MacBook) AND services (iCloud, Apple Music, App Store). A local phone shop might sell phones (product) and offer repair services (service). Diversification reduces risk."
    },
    {
      id: 4,
      title: "Value Proposition",
      content: "Your value proposition is WHY customers choose you over competitors. It's the unique combination of benefits you provide that others don't. This could be price, quality, convenience, customer service, or a unique feature that solves a specific problem.",
      example: "Domino's Pizza: '30 minutes or free delivery' - they competed on speed and reliability, not just taste. This clear value proposition made them stand out in a crowded market and built customer loyalty."
    },
    {
      id: 5,
      title: "Target Market & Customer Segmentation",
      content: "You can't serve everyone effectively. Focus on a specific group of people with similar needs, problems, and buying behavior. Understanding your ideal customer deeply is more valuable than trying to appeal to everyone broadly.",
      example: "Instead of 'everyone needs food,' focus on 'busy professionals in Colombo who want healthy lunch delivery under LKR 500.' This specific targeting helps you create better products and marketing messages."
    }
  ];

  res.json({ content: foundations });
});

app.get('/api/simulator/secrets', (req, res) => {
  const secrets = [
    {
      id: 1,
      title: "Start Small, Think Big",
      content: "Begin with a minimum viable version of your idea. You don't need perfection to start - you need to start to achieve perfection. Most successful businesses began much smaller and simpler than their current form. The key is to launch quickly, learn from real customers, and improve continuously.",
      tip: "Launch with 1 product or service, get real customer feedback, then improve and expand based on what you learn. Don't spend months planning - spend weeks building and testing."
    },
    {
      id: 2,
      title: "Listen to Your Market",
      content: "Your customers will tell you exactly what they want if you pay attention. Their complaints are your biggest opportunities for improvement or new products. Successful entrepreneurs are great listeners who turn customer problems into profitable solutions.",
      tip: "Spend time in Facebook groups, online forums, or physical places where your target customers gather. Listen to their conversations and complaints - these are goldmines for business ideas."
    },
    {
      id: 3,
      title: "Test Before You Invest",
      content: "Validate your business idea with real customers before spending significant money. Pre-sell when possible to reduce risk and ensure there's actual demand. Many businesses fail because they build something nobody wants - avoid this trap.",
      tip: "Create a simple landing page describing your idea and see if people sign up or pre-order. If you can't get 10 people interested, you might need to pivot or improve your idea."
    },
    {
      id: 4,
      title: "Cash Flow is King",
      content: "Cash flow (money in vs money out) is more important than profit in the early days. You need positive cash flow to survive and grow. Many profitable businesses fail because they run out of cash while waiting for payments.",
      tip: "Track your cash flow weekly, not monthly. Know exactly when money comes in and goes out. Plan for the gaps and always keep some emergency cash reserves."
    },
    {
      id: 5,
      title: "Build Systems, Not Jobs",
      content: "Create processes and systems that work without you being there 24/7. Document everything so others can help you grow. The goal is to build a business that runs smoothly even when you're not actively working in it every day.",
      tip: "If you can't take a 2-week vacation without the business suffering, you have a job, not a business. Start documenting your processes early and train others to handle routine tasks."
    }
  ];

  res.json({ content: secrets });
});

// ==================== BUSINESS IDEAS GENERATOR ====================

// UPDATED: Generate business ideas with custom count
app.post('/api/ideas/generate', async (req, res) => {
  const { userId, passion, pain, profession, pen, ideaCount = 10 } = req.body;

  if (!userId || !passion || !pain || !profession || !pen) {
    return res.status(400).json({ error: 'All 4Ps fields are required' });
  }

  if (passion.length < 10 || pain.length < 10 || profession.length < 10 || pen.length < 10) {
    return res.status(400).json({ error: 'Each field must be at least 10 characters long' });
  }

  // Validate idea count
  const requestedCount = parseInt(ideaCount);
  if (isNaN(requestedCount) || requestedCount < 1 || requestedCount > 10) {
    return res.status(400).json({ error: 'Idea count must be between 1 and 10' });
  }

  try {
    await validateUserExists(userId);
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }

  try {
    const fourPsData = { passion: passion.trim(), pain: pain.trim(), profession: profession.trim(), pen: pen.trim() };
    console.log(`🚀 Generating ${requestedCount} business ideas for user ${userId} using Groq AI...`);
    
    const generatedIdeas = await generateBusinessIdeas(fourPsData, requestedCount);

    const query = `
      INSERT INTO business_ideas (user_id, passion, pain, profession, pen, generated_ideas)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    db.run(query, [userId, passion.trim(), pain.trim(), profession.trim(), pen.trim(), JSON.stringify(generatedIdeas)], 
      function(err) {
        if (err) {
          console.error('Ideas save error:', err);
          return res.status(500).json({ error: 'Failed to save generated ideas' });
        }

        console.log(`✅ Generated and saved ${generatedIdeas.length} business ideas for user ${userId} using Groq`);
        res.json({
          message: `${generatedIdeas.length} Business ideas generated successfully using Groq AI`,
          fourPs: fourPsData,
          ideas: generatedIdeas,
          count: generatedIdeas.length,
          requestedCount: requestedCount,
          id: this.lastID,
          aiProvider: 'Groq (Llama3)'
        });
      });

  } catch (error) {
    console.error('Ideas generation error:', error);
    res.status(500).json({ 
      error: 'Failed to generate business ideas',
      details: process.env.NODE_ENV === 'development' ? error.message : 'Please try again later'
    });
  }
});

app.get('/api/ideas/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const query = 'SELECT * FROM business_ideas WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
  db.get(query, [userId], (err, data) => {
    if (err) {
      console.error('Ideas fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json({ fourPs: null, ideas: [] });
    }

    let ideas = [];
    try {
      ideas = JSON.parse(data.generated_ideas);
    } catch (parseError) {
      console.error('Error parsing saved ideas:', parseError);
    }

    res.json({
      fourPs: {
        passion: data.passion,
        pain: data.pain,
        profession: data.profession,
        pen: data.pen
      },
      ideas: ideas,
      count: ideas.length,
      createdAt: data.created_at
    });
  });
});

// ==================== IDEA SELECTION & EVALUATION ====================

app.post('/api/evaluation/select-ideas', async (req, res) => {
  const { userId, selectedIdeas } = req.body;

  console.log('📥 RECEIVED REQUEST TO SAVE SELECTED IDEAS');
  console.log('📋 Request body:', { 
    userId, 
    selectedIdeasCount: selectedIdeas ? selectedIdeas.length : 0,
    selectedIdeasType: typeof selectedIdeas,
    hasSelectedIdeas: !!selectedIdeas
  });

  if (!userId) {
    console.log('❌ VALIDATION FAILED: Missing userId');
    return res.status(400).json({ error: 'User ID is required' });
  }

  const userIdInt = parseInt(userId);
  if (isNaN(userIdInt)) {
    console.log('❌ VALIDATION FAILED: Invalid userId type:', typeof userId);
    return res.status(400).json({ error: 'User ID must be a valid number' });
  }

  if (!selectedIdeas) {
    console.log('❌ VALIDATION FAILED: Missing selectedIdeas');
    return res.status(400).json({ error: 'Selected ideas are required' });
  }

  if (!Array.isArray(selectedIdeas)) {
    console.log('❌ VALIDATION FAILED: selectedIdeas is not an array, type:', typeof selectedIdeas);
    return res.status(400).json({ error: 'Selected ideas must be an array' });
  }

  if (selectedIdeas.length === 0) {
    console.log('❌ VALIDATION FAILED: Empty selectedIdeas array');
    return res.status(400).json({ error: 'At least one idea must be selected' });
  }

  console.log('✅ BASIC VALIDATION PASSED');

  try {
    console.log('🔍 Validating user exists...');
    await validateUserExists(userIdInt);
    console.log('✅ USER VALIDATION PASSED');

    const cleanedSelectedIdeas = selectedIdeas.map((idea, index) => {
      const cleanedIdea = {
        id: idea.id || (index + 1),
        name: idea.name || idea.title || `Business Idea ${index + 1}`,
        title: idea.title || idea.name || `Business Idea ${index + 1}`,
        description: idea.description || 'Business opportunity tailored to your profile',
        targetMarket: idea.targetMarket || 'General market',
        estimatedCost: idea.estimatedCost || idea.startupCost || 'LKR 100,000',
        startupCost: idea.startupCost || idea.estimatedCost || 'LKR 100,000',
        whyItFits: idea.whyItFits || 'Based on your unique 4Ps profile',
        firstSteps: idea.firstSteps || 'Research and plan your business'
      };
      
      console.log(`📋 Cleaned idea ${index + 1}:`, { id: cleanedIdea.id, name: cleanedIdea.name });
      return cleanedIdea;
    });

    console.log('✅ IDEAS CLEANING COMPLETED');

    const selectedIdeasJson = JSON.stringify(cleanedSelectedIdeas);
    console.log('📋 JSON Length:', selectedIdeasJson.length);

    const saveSelectedIdeas = () => {
      return new Promise((resolve, reject) => {
        const query = `INSERT OR REPLACE INTO selected_ideas (user_id, selected_ideas, created_at) VALUES (?, ?, datetime('now'))`;
        
        console.log('💾 EXECUTING DATABASE QUERY...');

        db.run(query, [userIdInt, selectedIdeasJson], function(err) {
          if (err) {
            console.error('❌ DATABASE ERROR:', {
              message: err.message,
              code: err.code,
              errno: err.errno
            });
            reject(err);
          } else {
            console.log('✅ DATABASE INSERT SUCCESSFUL');
            console.log('📋 Last ID:', this.lastID);
            console.log('📋 Changes:', this.changes);
            resolve({
              id: this.lastID,
              changes: this.changes
            });
          }
        });
      });
    };

    const result = await saveSelectedIdeas();

    console.log('🎉 SUCCESS: Selected ideas saved successfully');
    
    const response = {
      message: 'Selected ideas saved successfully',
      selectedIdeas: cleanedSelectedIdeas,
      count: cleanedSelectedIdeas.length,
      id: result.id,
      userId: userIdInt,
      timestamp: new Date().toISOString()
    };

    console.log('📤 SENDING SUCCESS RESPONSE');
    res.json(response);

  } catch (error) {
    console.error('❌ OPERATION FAILED:', error);
    
    let statusCode = 500;
    let errorMessage = 'Failed to save selected ideas';
    
    if (error.message.includes('not found')) {
      statusCode = 404;
      errorMessage = 'User not found. Please log out and log in again.';
    } else if (error.message.includes('FOREIGN KEY')) {
      statusCode = 400;
      errorMessage = 'Database relationship error. Please refresh and try again.';
    } else if (error.code === 'SQLITE_CONSTRAINT') {
      statusCode = 400;
      errorMessage = 'Database constraint violation. Please check your data.';
    }

    res.status(statusCode).json({ 
      error: errorMessage,
      details: process.env.NODE_ENV === 'development' ? error.message : undefined,
      code: error.code,
      timestamp: new Date().toISOString()
    });
  }
});

app.get('/api/evaluation/selected-ideas/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  console.log('📥 FETCHING SELECTED IDEAS FOR USER:', userId);

  if (isNaN(userId)) {
    console.log('❌ Invalid user ID:', req.params.userId);
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  validateUserExists(userId)
    .then(() => {
      console.log('✅ User validation passed, fetching selected ideas');
      
      const query = 'SELECT * FROM selected_ideas WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
      
      console.log('💾 EXECUTING QUERY:', query);
      console.log('📋 Parameters:', [userId]);

      db.get(query, [userId], (err, data) => {
        if (err) {
          console.error('❌ DATABASE FETCH ERROR:', err);
          return res.status(500).json({ 
            error: 'Database error while fetching selected ideas',
            details: err.message
          });
        }

        if (!data) {
          console.log('⚠️ NO SELECTED IDEAS FOUND FOR USER:', userId);
          return res.json({ 
            selectedIdeas: [],
            count: 0,
            message: 'No selected ideas found'
          });
        }

        let selectedIdeas = [];
        try {
          selectedIdeas = JSON.parse(data.selected_ideas);
          console.log('✅ SUCCESSFULLY PARSED SELECTED IDEAS');
          console.log('📋 Count:', selectedIdeas.length);
        } catch (parseError) {
          console.error('❌ ERROR PARSING SELECTED IDEAS:', parseError);
          return res.status(500).json({ 
            error: 'Error parsing selected ideas data',
            details: parseError.message
          });
        }

        const response = {
          selectedIdeas: selectedIdeas,
          count: selectedIdeas.length,
          createdAt: data.created_at,
          userId: userId
        };

        console.log('📤 SENDING SELECTED IDEAS RESPONSE');
        res.json(response);
      });
    })
    .catch((error) => {
      console.error('❌ USER VALIDATION FAILED:', error);
      res.status(404).json({ 
        error: 'User not found',
        details: error.message
      });
    });
});

app.post('/api/evaluation/evaluate', async (req, res) => {
  const { userId, evaluations } = req.body;

  if (!userId || !evaluations || !Array.isArray(evaluations)) {
    return res.status(400).json({ error: 'User ID and evaluations are required' });
  }

  try {
    await validateUserExists(userId);
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }

  const evaluatedIdeas = evaluations.map(evaluation => {
    const { idea, scores } = evaluation;
    
    const totalScore = scores.marketDemand + scores.scalability + scores.personalInterest + 
                      scores.startupCost + scores.riskLevel;
    
    return {
      ...idea,
      evaluation: scores,
      totalScore: totalScore,
      maxScore: 50
    };
  });

  evaluatedIdeas.sort((a, b) => b.totalScore - a.totalScore);
  const bestIdea = evaluatedIdeas[0];

  const query = `
    INSERT OR REPLACE INTO idea_evaluations (user_id, evaluations, best_idea, created_at)
    VALUES (?, ?, ?, datetime('now'))
  `;

  db.run(query, [userId, JSON.stringify(evaluatedIdeas), JSON.stringify(bestIdea)], function(err) {
    if (err) {
      console.error('Evaluation save error:', err);
      return res.status(500).json({ error: 'Failed to save evaluation' });
    }

    console.log(`✅ Evaluated and saved ${evaluatedIdeas.length} ideas for user ${userId}`);
    console.log(`🏆 Best idea: "${bestIdea.name}" with score ${bestIdea.totalScore}/${bestIdea.maxScore}`);
    
    res.json({
      message: 'Ideas evaluated successfully',
      evaluatedIdeas: evaluatedIdeas,
      bestIdea: bestIdea,
      id: this.lastID
    });
  });
});

app.get('/api/evaluation/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const query = 'SELECT * FROM idea_evaluations WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
  db.get(query, [userId], (err, data) => {
    if (err) {
      console.error('Evaluation fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json({ evaluations: [], bestIdea: null });
    }

    let evaluations = [];
    let bestIdea = null;
    try {
      evaluations = JSON.parse(data.evaluations);
      bestIdea = JSON.parse(data.best_idea);
    } catch (parseError) {
      console.error('Error parsing evaluation data:', parseError);
    }

    res.json({
      evaluations: evaluations,
      bestIdea: bestIdea,
      createdAt: data.created_at
    });
  });
});

// ==================== CUSTOMER ANALYSIS ====================

// UPDATED: Customer analysis with Groq AI
app.post('/api/customer-analysis/analyze', async (req, res) => {
  const { userId, businessIdea, targetMarket } = req.body;

  if (!userId || !businessIdea || !targetMarket) {
    return res.status(400).json({ error: 'User ID, business idea, and target market are required' });
  }

  try {
    await validateUserExists(userId);
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }

  try {
    console.log(`🚀 Generating customer analysis for user ${userId} using Groq AI...`);
    const customerAnalysis = await generateCustomerAnalysis(businessIdea, targetMarket);

    const query = `
      INSERT OR REPLACE INTO customer_analysis (user_id, business_idea, target_market, analysis_data, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `;

    db.run(query, [userId, businessIdea, targetMarket, JSON.stringify(customerAnalysis)], function(err) {
      if (err) {
        console.error('Customer analysis save error:', err);
        return res.status(500).json({ error: 'Failed to save customer analysis' });
      }

      console.log(`✅ Customer analysis completed for user ${userId} using Groq AI`);
      res.json({
        message: 'Customer analysis completed successfully using Groq AI',
        analysis: customerAnalysis,
        id: this.lastID,
        aiProvider: 'Groq (Llama3)'
      });
    });

  } catch (error) {
    console.error('Customer analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to analyze customers',
      details: process.env.NODE_ENV === 'development' ? error.message : 'Please try again later'
    });
  }
});

app.get('/api/customer-analysis/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const query = 'SELECT * FROM customer_analysis WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
  db.get(query, [userId], (err, data) => {
    if (err) {
      console.error('Customer analysis fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json({ analysis: null });
    }

    let analysis = null;
    try {
      analysis = JSON.parse(data.analysis_data);
    } catch (parseError) {
      console.error('Error parsing customer analysis:', parseError);
    }

    res.json({
      businessIdea: data.business_idea,
      targetMarket: data.target_market,
      analysis: analysis,
      createdAt: data.created_at
    });
  });
});

// ==================== COMPETITOR ANALYSIS ====================

// UPDATED: Competitor analysis with Groq AI
app.post('/api/competitor-analysis/analyze', async (req, res) => {
  const { userId, businessIdea, industry } = req.body;

  if (!userId || !businessIdea || !industry) {
    return res.status(400).json({ error: 'User ID, business idea, and industry are required' });
  }

  try {
    await validateUserExists(userId);
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }

  try {
    console.log(`🚀 Generating competitor analysis for user ${userId} using Groq AI...`);
    const competitorAnalysis = await generateCompetitorAnalysis(businessIdea, industry);

    const query = `
      INSERT OR REPLACE INTO competitor_analysis (user_id, business_idea, industry, analysis_data, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `;

    db.run(query, [userId, businessIdea, industry, JSON.stringify(competitorAnalysis)], function(err) {
      if (err) {
        console.error('Competitor analysis save error:', err);
        return res.status(500).json({ error: 'Failed to save competitor analysis' });
      }

      console.log(`✅ Competitor analysis completed for user ${userId} using Groq AI`);
      res.json({
        message: 'Competitor analysis completed successfully using Groq AI',
        analysis: competitorAnalysis,
        id: this.lastID,
        aiProvider: 'Groq (Llama3)'
      });
    });

  } catch (error) {
    console.error('Competitor analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to analyze competitors',
      details: process.env.NODE_ENV === 'development' ? error.message : 'Please try again later'
    });
  }
});

app.get('/api/competitor-analysis/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const query = 'SELECT * FROM competitor_analysis WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
  db.get(query, [userId], (err, data) => {
    if (err) {
      console.error('Competitor analysis fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json({ analysis: null });
    }

    let analysis = null;
    try {
      analysis = JSON.parse(data.analysis_data);
    } catch (parseError) {
      console.error('Error parsing competitor analysis:', parseError);
    }

    res.json({
      businessIdea: data.business_idea,
      industry: data.industry,
      analysis: analysis,
      createdAt: data.created_at
    });
  });
});

// ==================== MARKET ANALYSIS ====================

// UPDATED: Market analysis with Groq AI
app.post('/api/market-analysis/analyze', async (req, res) => {
  const { userId, businessIdea, industry, targetMarket } = req.body;

  if (!userId || !businessIdea || !industry || !targetMarket) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    await validateUserExists(userId);
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }

  try {
    console.log(`🚀 Generating market analysis for user ${userId} using Groq AI...`);
    const marketAnalysis = await generateMarketAnalysis(businessIdea, industry, targetMarket);

    const query = `
      INSERT OR REPLACE INTO market_analysis (user_id, business_idea, industry, target_market, analysis_data, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'))
    `;

    db.run(query, [userId, businessIdea, industry, targetMarket, JSON.stringify(marketAnalysis)], function(err) {
      if (err) {
        console.error('Market analysis save error:', err);
        return res.status(500).json({ error: 'Failed to save market analysis' });
      }

      console.log(`✅ Market analysis completed for user ${userId} using Groq AI`);
      res.json({
        message: 'Market analysis completed successfully using Groq AI',
        analysis: marketAnalysis,
        id: this.lastID,
        aiProvider: 'Groq (Llama3)'
      });
    });

  } catch (error) {
    console.error('Market analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to analyze market',
      details: process.env.NODE_ENV === 'development' ? error.message : 'Please try again later'
    });
  }
});

app.get('/api/market-analysis/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const query = 'SELECT * FROM market_analysis WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
  db.get(query, [userId], (err, data) => {
    if (err) {
      console.error('Market analysis fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json({ analysis: null });
    }

    let analysis = null;
    try {
      analysis = JSON.parse(data.analysis_data);
    } catch (parseError) {
      console.error('Error parsing market analysis:', parseError);
    }

    res.json({
      businessIdea: data.business_idea,
      industry: data.industry,
      targetMarket: data.target_market,
      analysis: analysis,
      createdAt: data.created_at
    });
  });
});

// ==================== BUSINESS PLAN GENERATOR ====================

// Business plan generation (keeping existing functionality)
app.post('/api/business-plan/generate', async (req, res) => {
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  try {
    await validateUserExists(userId);
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }

  try {
    const userData = await new Promise((resolve, reject) => {
      const query = 'SELECT * FROM users WHERE id = ?';
      db.get(query, [userId], (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });

    const freedomData = await new Promise((resolve, reject) => {
      const query = 'SELECT * FROM freedom_calculations WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
      db.get(query, [userId], (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });

    const evaluationData = await new Promise((resolve, reject) => {
      const query = 'SELECT * FROM idea_evaluations WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
      db.get(query, [userId], (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });

    const customerData = await new Promise((resolve, reject) => {
      const query = 'SELECT * FROM customer_analysis WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
      db.get(query, [userId], (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });

    const competitorData = await new Promise((resolve, reject) => {
      const query = 'SELECT * FROM competitor_analysis WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
      db.get(query, [userId], (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });

    const marketData = await new Promise((resolve, reject) => {
      const query = 'SELECT * FROM market_analysis WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
      db.get(query, [userId], (err, data) => {
        if (err) reject(err);
        else resolve(data);
      });
    });

    const bestIdea = evaluationData ? JSON.parse(evaluationData.best_idea) : null;
    const customerAnalysis = customerData ? JSON.parse(customerData.analysis_data) : null;
    const competitorAnalysis = competitorData ? JSON.parse(competitorData.analysis_data) : null;
    const marketAnalysis = marketData ? JSON.parse(marketData.analysis_data) : null;

    if (!bestIdea) {
      return res.status(400).json({ error: 'No business idea selected. Please complete the idea evaluation first.' });
    }

    const businessPlan = {
      metadata: {
        generatedFor: userData.name,
        generatedDate: new Date().toISOString(),
        businessIdea: bestIdea.name,
        aiProvider: 'Groq (Llama3)'
      },
      executiveSummary: {
        businessOverview: bestIdea.description,
        freedomNumber: freedomData ? `LKR ${freedomData.freedom_number.toLocaleString()}` : 'Not calculated',
        keyInsights: [
          `Selected from evaluated alternatives using Groq AI based on market potential`,
          customerAnalysis ? `Target market of ${customerAnalysis.marketSize?.serviceableMarket || '15,000-20,000'} potential customers` : 'Market research pending',
          competitorAnalysis ? `Competitive advantages identified in market analysis` : 'Competitive analysis pending',
          `Financial goal: ${freedomData ? `LKR ${freedomData.freedom_number.toLocaleString()} monthly income` : 'Freedom number not set'}`
        ]
      },
      businessDescription: {
        selectedIdea: bestIdea,
        whyChosen: bestIdea.evaluation ? 
          `Scored ${bestIdea.totalScore}/${bestIdea.maxScore} in evaluation matrix based on market demand, scalability, personal interest, startup cost, and risk level.` :
          'Selected based on alignment with personal profile and market opportunity.',
        businessModel: 'Service/Product-based business model focused on solving customer problems',
        valueProposition: bestIdea.whyItFits || 'Addresses specific market need with unique approach'
      },
      marketAnalysis: marketAnalysis || {
        marketSize: 'Market analysis pending - estimated LKR 50 million target segment',
        trends: ['Growing digital adoption', 'Increasing demand for convenience', 'Rising middle class'],
        opportunities: ['Underserved market segments', 'Technology gap', 'Quality service demand'],
        threats: ['Economic uncertainty', 'Competition', 'Regulatory changes']
      },
      customerAnalysis: customerAnalysis || {
        primaryDemographics: 'Urban professionals aged 25-45 with LKR 50,000-150,000 monthly income',
        targetMarket: bestIdea.targetMarket || 'Local customers seeking quality solutions',
        customerNeeds: 'Convenience, quality, reliability, value for money',
        marketSize: 'Estimated 15,000-20,000 potential customers'
      },
      competitorAnalysis: competitorAnalysis || {
        competitive: 'Competitive landscape analysis pending',
        advantages: ['Personalized approach', 'Modern technology', 'Customer focus'],
        differentiation: 'Superior customer experience and innovative solutions'
      },
      businessGoals: {
        freedomNumber: freedomData ? {
          monthlyTarget: `LKR ${freedomData.freedom_number.toLocaleString()}`,
          currentIncome: `LKR ${freedomData.monthly_income.toLocaleString()}`,
          gap: `LKR ${(freedomData.freedom_number - freedomData.monthly_income).toLocaleString()}`,
          timeline: '12-18 months to reach target'
        } : {
          monthlyTarget: 'Not calculated',
          note: 'Complete Freedom Number calculation to set financial goals'
        },
        shortTerm: ['Launch minimum viable product', 'Acquire first 50 customers', 'Establish operations'],
        longTerm: ['Scale to target market', 'Achieve freedom number', 'Expand offerings']
      },
      marketingStrategy: {
        channels: ['Digital marketing', 'Social media', 'Word of mouth', 'Local partnerships'],
        positioning: 'Premium quality at competitive prices with excellent customer service',
        acquisition: customerAnalysis?.buyingBehavior?.preferredChannels || ['Online platforms', 'Referrals'],
        retention: 'Focus on customer satisfaction and repeat business'
      },
      financialPlan: {
        startupCosts: bestIdea.estimatedCost || bestIdea.startupCost || 'LKR 100,000',
        revenueModel: 'Direct sales/service fees with potential for recurring revenue',
        profitMargin: '30-40% target margin after covering costs',
        breakeven: '6-12 months depending on customer acquisition rate',
        freedomTimeline: freedomData ? 
          `Estimated ${Math.ceil((freedomData.freedom_number - freedomData.monthly_income) / (freedomData.freedom_number * 0.3))} months to reach freedom number` :
          'Calculate freedom number to determine timeline'
      },
      conclusion: {
        viability: 'Business idea shows strong potential based on Groq AI analysis and market research',
        reasons: [
          'Aligns with personal skills and interests',
          'Addresses real market need',
          'Manageable startup costs',
          'Clear path to profitability'
        ],
        nextSteps: [
          bestIdea.firstSteps || 'Develop detailed business plan',
          'Validate concept with potential customers',
          'Secure initial funding',
          'Launch pilot program'
        ]
      }
    };

    const query = `
      INSERT OR REPLACE INTO business_plans (user_id, business_plan_data, created_at)
      VALUES (?, ?, datetime('now'))
    `;

    db.run(query, [userId, JSON.stringify(businessPlan)], function(err) {
      if (err) {
        console.error('Business plan save error:', err);
        return res.status(500).json({ error: 'Failed to save business plan' });
      }

      console.log(`✅ Business plan generated for user ${userId} using Groq AI`);
      res.json({
        message: 'Business plan generated successfully using Groq AI',
        businessPlan: businessPlan,
        id: this.lastID
      });
    });

  } catch (error) {
    console.error('Business plan generation error:', error);
    res.status(500).json({ error: 'Failed to generate business plan' });
  }
});

app.get('/api/business-plan/:userId', (req, res) => {
  const userId = parseInt(req.params.userId);

  if (isNaN(userId)) {
    return res.status(400).json({ error: 'Invalid user ID' });
  }

  const query = 'SELECT * FROM business_plans WHERE user_id = ? ORDER BY created_at DESC LIMIT 1';
  db.get(query, [userId], (err, data) => {
    if (err) {
      console.error('Business plan fetch error:', err);
      return res.status(500).json({ error: 'Database error' });
    }

    if (!data) {
      return res.json({ businessPlan: null });
    }

    let businessPlan = null;
    try {
      businessPlan = JSON.parse(data.business_plan_data);
    } catch (parseError) {
      console.error('Error parsing business plan:', parseError);
    }

    res.json({
      businessPlan: businessPlan,
      createdAt: data.created_at
    });
  });
});

// ==================== ERROR HANDLING ====================

app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    message: `The route ${req.method} ${req.originalUrl} does not exist`
  });
});

app.use((err, req, res, next) => {
  console.error('Global error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// ==================== START SERVER ====================

app.listen(PORT, () => {
  console.log(`🚀 Skill2Startup Server running on http://localhost:${PORT}`);
  console.log(`📁 Database: ${dbPath}`);
  console.log(`🤖 Groq AI: ${process.env.GROQ_API_KEY ? '✅ Connected (Llama3)' : '❌ Not configured'}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('');
  console.log('📋 Available endpoints:');
  console.log('  GET  /api/health');
  console.log('  GET  /api/debug/database');
  console.log('  GET  /api/debug/user/:userId');
  console.log('  POST /api/debug/create-test-user');
  console.log('  POST /api/auth/register');
  console.log('  POST /api/auth/login');
  console.log('  GET  /api/user/:userId');
  console.log('  POST /api/freedom/calculate');
  console.log('  GET  /api/freedom/:userId');
  console.log('  GET  /api/simulator/foundations');
  console.log('  GET  /api/simulator/secrets');
  console.log('  POST /api/ideas/generate  ← ENHANCED WITH CUSTOM COUNT');
  console.log('  GET  /api/ideas/:userId');
  console.log('  POST /api/evaluation/select-ideas');
  console.log('  GET  /api/evaluation/selected-ideas/:userId');
  console.log('  POST /api/evaluation/evaluate');
  console.log('  GET  /api/evaluation/:userId');
  console.log('  POST /api/customer-analysis/analyze  ← ENHANCED WITH GROQ AI');
  console.log('  GET  /api/customer-analysis/:userId');
  console.log('  POST /api/competitor-analysis/analyze  ← ENHANCED WITH GROQ AI');
  console.log('  GET  /api/competitor-analysis/:userId');
  console.log('  POST /api/market-analysis/analyze  ← ENHANCED WITH GROQ AI');
  console.log('  GET  /api/market-analysis/:userId');
  console.log('  POST /api/business-plan/generate');
  console.log('  GET  /api/business-plan/:userId');
  console.log('');
  console.log('🎯 NOW FULLY ENHANCED WITH GROQ AI - BETTER ANALYSIS & INSIGHTS!');
  console.log('');
});

process.on('SIGINT', () => {
  console.log('\n👋 Shutting down server gracefully...');
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err);
    } else {
      console.log('✅ Database connection closed.');
    }
    process.exit(0);
  });
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});