import { getRecommendedSchemes } from "@/lib/eligibilityEngine";
import { useSchemesStore } from "@/lib/schemesStore";
import { ChatMessage, EntrepreneurProfile, SchemeDetail } from "@niti-ai/types";

type QueryIntent =
  | "greeting"
  | "gratitude"
  | "identity_help"
  | "latest_schemes"
  | "list_all"
  | "range_filter"
  | "personal_eligibility"
  | "compare"
  | "documents"
  | "application"
  | "eligibility_criteria"
  | "financial_calc"
  | "collateral_interest"
  | "benefits"
  | "category_discovery"
  | "scheme_overview"
  | "out_of_scope";

interface ScoredScheme {
  scheme: SchemeDetail;
  score: number;
  directMatch: boolean;
}

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "am", "was", "were", "be", "been", "being",
  "what", "which", "who", "whom", "whose", "where", "when", "why", "how",
  "can", "could", "should", "would", "will", "do", "does", "did", "have", "has", "had",
  "i", "me", "my", "we", "our", "you", "your", "it", "its", "this", "that", "these", "those",
  "in", "on", "at", "to", "for", "of", "with", "from", "by", "about", "as", "into", "or", "and",
  "tell", "explain", "give", "show", "get", "know", "need", "want", "please", "pls",
  "scheme", "schemes", "yojana", "yojanaen", "govt", "government",
  "kya", "hai", "hain", "kaise", "kaun", "kaunsi", "kaunsa", "ke", "ka", "ki", "ko", "se", "me", "mein", "par", "pe", "batao", "bataiye", "bataye", "chahiye", "milega", "milegi", "hoga", "kare", "karein", "karna", "mujhe", "mera", "meri", "mere", "hum", "aap"
]);

const BILINGUAL_MAP: Record<string, string[]> = {
  "महिला": ["women", "female"],
  "महिलाओं": ["women", "female"],
  "औरत": ["women", "female"],
  "mahila": ["women", "female"],
  "female": ["women", "female"],
  "lady": ["women"],
  "ladies": ["women"],
  "ऋण": ["loan", "credit"],
  "लोन": ["loan", "credit"],
  "कर्ज": ["loan", "credit"],
  "karz": ["loan", "credit"],
  "rin": ["loan", "credit"],
  "सब्सिडी": ["subsidy", "grant"],
  "अनुदान": ["subsidy", "grant"],
  "chhoot": ["subsidy"],
  "दस्तावेज": ["documents", "document"],
  "दस्तावेज़": ["documents", "document"],
  "कागज": ["documents"],
  "kagaz": ["documents"],
  "kagajat": ["documents"],
  "papers": ["documents"],
  "पात्रता": ["eligibility", "eligible"],
  "योग्यता": ["eligibility", "eligible"],
  "patrata": ["eligibility", "eligible"],
  "yogyata": ["eligibility", "eligible"],
  "आवेदन": ["apply", "application"],
  "aavedan": ["apply", "application"],
  "फॉर्म": ["apply", "form"],
  "ब्याज": ["interest"],
  "byaj": ["interest"],
  "गारंटी": ["collateral", "guarantee"],
  "girvi": ["collateral"],
  "कारीगर": ["artisan", "vishwakarma"],
  "shilpkar": ["artisan"],
  "खाद्य": ["food", "processing"],
  "उद्यम": ["enterprise", "business"],
  "व्यापार": ["business", "trading"],
  "vyapar": ["business", "trading"],
  "उम्र": ["age"],
  "aayu": ["age"],
  "तुलना": ["compare"],
  "antar": ["compare", "difference"],
  "fark": ["compare", "difference"],
  "मुद्रा": ["mudra"],
  "विश्वकर्मा": ["vishwakarma"],
  "स्टैंडअप": ["standup"],
  "स्टार्टअप": ["startup"],
  "ग्रामीण": ["rural"],
  "gaon": ["rural"],
  "village": ["rural"],
  "शहरी": ["urban"],
  "bakery": ["food", "processing", "pmfme"],
  "dairy": ["food", "processing", "pmfme"],
  "spice": ["food", "processing", "pmfme"],
  "pickle": ["food", "processing", "pmfme"],
  "shop": ["micro", "trading", "mudra"],
  "kirana": ["micro", "trading", "mudra"],
  "retail": ["trading", "mudra", "cgtmse"],
  "tech": ["startup", "sisfs", "elevate", "technology"],
  "software": ["startup", "sisfs", "elevate", "technology"],
  "app": ["startup", "sisfs", "elevate"],
  "ai": ["startup", "sisfs", "elevate"],
  "carpenter": ["artisan", "vishwakarma"],
  "tailor": ["artisan", "vishwakarma"],
  "barber": ["artisan", "vishwakarma"],
  "goldsmith": ["artisan", "vishwakarma"],
  "potter": ["artisan", "vishwakarma"],
  "mason": ["artisan", "vishwakarma"],
  "handicraft": ["artisan", "vishwakarma", "odop"],
  "dalit": ["sc", "st"],
  "tribal": ["st", "sc"],
  "adivasi": ["st", "sc"],
  "minority": ["minority", "pmegp"],
  "obc": ["obc", "pmegp"],
  "sc": ["sc", "standup", "nssh"],
  "st": ["st", "standup", "nssh"],
};

const DIRECT_SLUG_PATTERNS: Array<{ slug: string; patterns: RegExp[] }> = [
  {
    slug: "pmegp",
    patterns: [/\bpmegp\b/i, /\bkvic\b/i, /\bkvib\b/i, /\bemployment generation programme\b/i]
  },
  {
    slug: "standup-india",
    patterns: [/\bstand[\s-]?up\s*india\b/i, /\bstandupmitra\b/i, /\bcgfsi\b/i, /\bstandup\b/i]
  },
  {
    slug: "pm-mudra",
    patterns: [/\bmudra\b/i, /\bpmmy\b/i, /\bshishu\b/i, /\bkishore\b/i, /\btarun\b/i, /\budyamimitra\b/i]
  },
  {
    slug: "cgtmse",
    patterns: [/\bcgtmse\b/i, /\bcredit guarantee fund trust\b/i, /\b5\s*crore\b/i]
  },
  {
    slug: "pm-vishwakarma",
    patterns: [/\bvishwakarma\b/i, /\b18 traditional\b/i, /\btoolkit\b/i]
  },
  {
    slug: "sisfs",
    patterns: [/\bsisfs\b/i, /\bseed fund\b/i, /\bstartup india seed\b/i, /\bdpiit\b/i]
  },
  {
    slug: "pmfme",
    patterns: [/\bpmfme\b/i, /\bfood processing\b/i, /\bmofpi\b/i]
  },
  {
    slug: "msme-zed",
    patterns: [/\bzed\b/i, /\bzero defect\b/i, /\bzero effect\b/i]
  },
  {
    slug: "nssh",
    patterns: [/\bnssh\b/i, /\bsc[\s-]?st hub\b/i, /\bnsic\b/i]
  },
  {
    slug: "mp-msme-policy",
    patterns: [/\bmadhya pradesh\b/i, /\bmp msme\b/i, /\bbhopal\b/i, /\bindore\b/i, /\bjabalpur\b/i, /\bgwalior\b/i, /\bujjain\b/i, /\bin mp\b/i]
  },
  {
    slug: "maha-cmegp",
    patterns: [/\bmaharashtra\b/i, /\bcmegp\b/i, /\bpune\b/i, /\bmumbai\b/i, /\bnagpur\b/i, /\bnashik\b/i]
  },
  {
    slug: "up-odop-scheme",
    patterns: [/\bodop\b/i, /\buttar pradesh\b/i, /\bone district one product\b/i, /\blucknow\b/i, /\bvaranasi\b/i, /\bkanpur\b/i, /\bchikankari\b/i, /\bin up\b/i]
  },
  {
    slug: "tamil-nadu-needs",
    patterns: [/\btamil nadu\b/i, /\btn needs\b/i, /\bneeds scheme\b/i, /\bchennai\b/i, /\bcoimbatore\b/i, /\bmadurai\b/i]
  },
  {
    slug: "karnataka-elevate",
    patterns: [/\bkarnataka\b/i, /\belevate\b/i, /\bidea2poc\b/i, /\bbengaluru\b/i, /\bbangalore\b/i, /\bk-tech\b/i]
  },
  {
    slug: "mcgs-msme",
    patterns: [/\bmcgs\b/i, /\bmutual credit guarantee\b/i, /\b100\s*crore\b/i]
  },
  {
    slug: "msme-team",
    patterns: [/\bmsme team\b/i, /\bondc\b/i, /\btrade enablement\b/i]
  },
  {
    slug: "cgss-startups",
    patterns: [/\bcgss\b/i, /\bcredit guarantee scheme for startups\b/i, /\b20\s*crore\b/i]
  },
  {
    slug: "ramp-msme",
    patterns: [/\bramp\b/i, /\braising and accelerating\b/i]
  },
  {
    slug: "pm-surya-ghar",
    patterns: [/\bsurya ghar\b/i, /\brooftop solar\b/i, /\bsolar\b/i, /\bmuft bijli\b/i]
  }
];

const INDIAN_STATES_OTHER = [
  "gujarat", "rajasthan", "bihar", "west bengal", "odisha", "kerala", "andhra pradesh",
  "telangana", "punjab", "haryana", "assam", "jharkhand", "chhattisgarh", "uttarakhand",
  "himachal pradesh", "delhi", "goa", "jammu", "kashmir", "chandigarh", "tripura", "manipur"
];

/**
 * NITI Saathi (नीति साथी) — Context-Aware, Multi-Intent Conversational Scheme Advisor
 * 100% Self-Hosted, Privacy-Preserving, Multilingual (English, Hindi, Hinglish).
 */
export class MultilingualRagAssistant {
  private get schemes(): SchemeDetail[] {
    return useSchemesStore.getState().schemes;
  }

  /**
   * Tokenize and expand query terms (with bilingual Hindi/Hinglish synonyms)
   */
  private extractTokens(query: string): string[] {
    const q = query.toLowerCase();
    // Ignore non-financial geographical "capital of <place>" phrases
    const sanitized = q.replace(/\bcapital of\b/g, " ");
    const raw = sanitized
      .replace(/[^\p{L}\p{N}\s%-]/gu, " ")
      .split(/\s+/)
      .filter(Boolean);

    const expanded = new Set<string>();
    for (const token of raw) {
      if (BILINGUAL_MAP[token]) {
        for (const mapped of BILINGUAL_MAP[token]) {
          expanded.add(mapped);
        }
      }
      if (!STOP_WORDS.has(token) && token.length > 1 && token !== "india" && token !== "indian") {
        expanded.add(token);
      }
    }
    return Array.from(expanded);
  }

  /**
   * Score and rank all schemes using weighted keyword + direct slug matching
   */
  public retrieveScored(query: string): ScoredScheme[] {
    const q = query.toLowerCase();
    const tokens = this.extractTokens(query);

    const directSlugs = new Set<string>();
    for (const entry of DIRECT_SLUG_PATTERNS) {
      if (entry.patterns.some((rx) => rx.test(q))) {
        directSlugs.add(entry.slug);
      }
    }

    const scored: ScoredScheme[] = this.schemes.map((scheme) => {
      let score = 0;
      const isDirect = directSlugs.has(scheme.slug);
      if (isDirect) score += 100;

      const nameLower = scheme.schemeName.toLowerCase();
      const shortLower = scheme.shortName.toLowerCase();
      const summaryLower = scheme.summary.toLowerCase();
      const descLower = scheme.description.toLowerCase();
      const sectorLower = (scheme.sector || "").toLowerCase();
      const tagsLower = (scheme.tags || []).join(" ").toLowerCase();
      const benefitsLower = scheme.benefitsSummary.join(" ").toLowerCase();
      const docsLower = scheme.documentsRequired.join(" ").toLowerCase();
      const statesLower = (scheme.eligibilityCriteria.statesApplicable || []).join(" ").toLowerCase();

      for (const token of tokens) {
        if (shortLower.includes(token)) score += 20;
        if (nameLower.includes(token)) score += 14;
        if (tagsLower.includes(token)) score += 12;
        if (sectorLower.includes(token)) score += 11;
        if (statesLower.includes(token)) score += 15;
        if (summaryLower.includes(token)) score += 7;
        if (descLower.includes(token)) score += 5;
        if (benefitsLower.includes(token)) score += 4;
        if (docsLower.includes(token)) score += 3;
      }

      if (tokens.includes("women") && (scheme.slug === "standup-india" || scheme.slug === "pmegp" || scheme.slug === "maha-cmegp" || scheme.slug === "tamil-nadu-needs")) {
        score += 18;
      }
      if ((tokens.includes("sc") || tokens.includes("st")) && (scheme.slug === "nssh" || scheme.slug === "standup-india" || scheme.slug === "pmegp")) {
        score += 18;
      }
      if ((tokens.includes("collateral") || tokens.includes("guarantee")) && (scheme.slug === "cgtmse" || scheme.slug === "pm-mudra" || scheme.slug === "pm-vishwakarma")) {
        score += 16;
      }
      if ((tokens.includes("startup") || tokens.includes("grant") || tokens.includes("technology")) && (scheme.slug === "sisfs" || scheme.slug === "karnataka-elevate")) {
        score += 16;
      }
      if (tokens.includes("artisan") && (scheme.slug === "pm-vishwakarma" || scheme.slug === "up-odop-scheme")) {
        score += 18;
      }
      if (tokens.includes("subsidy") && scheme.subsidyPercentage) {
        score += Math.min(scheme.subsidyPercentage / 5, 10);
      }
      if (tokens.includes("state") && scheme.governmentLevel === "state") {
        score += 14;
      }
      if (tokens.includes("central") && scheme.governmentLevel === "central") {
        score += 10;
      }

      return { scheme, score, directMatch: isDirect };
    });

    return scored
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Backward-compatible context retriever
   */
  public retrieveContext(query: string): SchemeDetail[] {
    const scored = this.retrieveScored(query);
    return scored.length > 0 ? scored.map((s) => s.scheme) : [];
  }

  /**
   * Recover scheme context from previous conversation turns when user asks follow-ups
   */
  private getHistorySchemes(history: ChatMessage[]): SchemeDetail[] {
    for (let i = history.length - 1; i >= 0; i--) {
      const msg = history[i];
      if (!msg) continue;
      if (msg.role === "assistant" && msg.citations && msg.citations.length > 0) {
        const found = msg.citations
          .map((c) => this.schemes.find((s) => s.id === c.schemeId || s.slug === c.slug))
          .filter((s): s is SchemeDetail => Boolean(s));
        if (found.length > 0) return found;
      }
      if (msg.role === "user") {
        const prevDirect = this.retrieveScored(msg.content).filter((s) => s.directMatch);
        if (prevDirect.length > 0) return prevDirect.map((s) => s.scheme);
      }
    }
    return [];
  }

  /**
   * Detect the user's exact conversational intent
   */
  private detectIntent(
    query: string,
    scored: ScoredScheme[],
    hasHistorySchemes: boolean
  ): QueryIntent {
    const q = query.toLowerCase().trim();
    const tokens = this.extractTokens(query);

    if (/^(hi+|hello+|hey+|namaste|namaskar|pranam|hii+|good morning|good afternoon|good evening|hola)\b[!.\s]*$/i.test(q) ||
        (/^(hi+|hello+|hey+|namaste|namaskar)\b/i.test(q) && tokens.length <= 2)) {
      return "greeting";
    }

    if (/^(thanks|thank you|thx|ty|dhanyawad|shukriya|ok thanks|great thanks|bye|goodbye)\b/i.test(q)) {
      return "gratitude";
    }

    if (/\b(who are you|what are you|what is niti|what can you do|how do you work|kaun ho|aap kaun|help me)\b/i.test(q) && scored.length === 0) {
      return "identity_help";
    }

    if (/\b(latest|newest|recent|new schemes|2026 schemes|2025 schemes|live update|bulletins|nayi yojana|taza|fresh schemes)\b/i.test(q) &&
        !scored.some((s) => s.directMatch)) {
      return "latest_schemes";
    }

    if (/\b(all schemes|list all|how many schemes|sabhi yojana|saari yojana|full list|directory|available schemes)\b/i.test(q) &&
        !scored.some((s) => s.directMatch)) {
      return "list_all";
    }

    // Funding range / amount filter queries (e.g. "scheme between range 2000000 - 10000000", "schemes under 10 lakh")
    const hasRangePattern =
      /\b(between|range|from|under|below|above|over|upto|up to|within)\b/i.test(q) &&
      /\d{4,}|\d+(?:\.\d+)?\s*(?:lakh|lakhs|lac|lacs|crore|cr|k)\b/i.test(q);
    const isBareAmountFilter =
      /\b(scheme|schemes|loan|loans|yojana|funding|grant)\b/i.test(q) &&
      /\d{5,}/.test(q) &&
      !scored.some((s) => s.directMatch) &&
      !/\b(calculate|calculation|subsidy kitni|emi)\b/i.test(q);
    if ((hasRangePattern || isBareAmountFilter) && !scored.some((s) => s.directMatch)) {
      return "range_filter";
    }

    if (/\b(am i eligible|my eligibility|for me|for my business|my profile|meri profile|mera business|mujhe kaun|mere liye|recommend|suggested for me)\b/i.test(q) &&
        !scored.some((s) => s.directMatch)) {
      return "personal_eligibility";
    }

    const directMatches = scored.filter((s) => s.directMatch);
    if (/\b(compare|comparison|vs|versus|difference|better|tulna|antar|fark)\b/i.test(q) || directMatches.length >= 2) {
      return "compare";
    }

    if (/\b(document|documents|doc|docs|kagaz|kagajat|papers|praman|patra|certificate|dpr|checklist|proof)\b/i.test(q)) {
      return "documents";
    }
    if (/\b(apply|application|process|form|registration|register|portal|website|link|url|aavedan|kaise kare|how to get|step)\b/i.test(q)) {
      return "application";
    }
    if (/\b(eligible|eligibility|criteria|age|qualify|qualification|who can|kaun apply|kaun le|patrata|yogyata|limit|turnover|require|requirement)\b/i.test(q)) {
      return "eligibility_criteria";
    }

    const hasCurrencyOrBudget =
      /\b(calculate|calculation|emi|subsidy kitni|how much subsidy|budget|project cost|investment|lakh|lac|crore|cr|rupee|rupees)\b/i.test(q) ||
      /₹|\brs\.?\s*\d+|\d+\s*(lakh|lac|l\b|crore|cr|k\b)/i.test(q);
    if (hasCurrencyOrBudget) {
      return "financial_calc";
    }

    if (/\b(collateral|guarantee|security|girvi|interest|rate|byaj|tenure|repayment|moratorium|margin money|shishu|kishore|tarun|funding range|loan amount|how much loan|maximum loan)\b/i.test(q)) {
      return "collateral_interest";
    }

    if (/\b(benefit|benefits|advantage|advantages|feature|features|fayda|fayde|profit|perk)\b/i.test(q)) {
      return "benefits";
    }

    if (directMatches.length === 1) {
      return "scheme_overview";
    }

    const isBroadDiscovery = /\b(women|mahila|sc|st|obc|minority|artisan|food|startup|tech|manufacturing|state|rural|urban|small business|other|another|more|best|top|loan|subsidy|grant|credit|msme|business|enterprise)\b/i.test(q);
    if (isBroadDiscovery && scored.length > 0) {
      return "category_discovery";
    }

    if (scored.length > 0 && scored[0]!.score >= 18) {
      return scored[0]!.score >= 28 ? "scheme_overview" : "category_discovery";
    }

    const looksLikeFollowUp = /\b(it|this|that|same|more|details|explain further|aur batao|iske|iska|iski|other|another|next)\b/i.test(q);
    if (hasHistorySchemes && looksLikeFollowUp) {
      return "scheme_overview";
    }

    return "out_of_scope";
  }

  /**
   * Main context-aware, multi-intent response generator
   */
  public generateResponse(
    query: string,
    history: ChatMessage[] = [],
    userLanguage: "en" | "hi" | "hinglish" = "en",
    profile?: Partial<EntrepreneurProfile>
  ): ChatMessage {
    const isHindiScript = /[\u0900-\u097F]/.test(query);
    const isHinglish =
      !isHindiScript &&
      (userLanguage === "hinglish" ||
        /\b(kaise|kya|milega|milegi|chahiye|yojana|kitna|kitni|hoga|kare|karein|batao|kripya|namaste|bataiye|bataye|paise|kaun|kaunsi|mere|mera|meri|bina|fayda|antar)\b/i.test(query));

    const scored = this.retrieveScored(query);
    const historySchemes = this.getHistorySchemes(history);
    const intent = this.detectIntent(query, scored, historySchemes.length > 0);

    if (intent === "greeting") {
      return this.buildGreetingResponse(isHindiScript, isHinglish, profile);
    }
    if (intent === "gratitude") {
      return this.buildGratitudeResponse(isHindiScript, isHinglish);
    }
    if (intent === "identity_help") {
      return this.buildIdentityResponse(isHindiScript, isHinglish);
    }
    if (intent === "latest_schemes") {
      return this.buildLatestSchemesResponse(isHindiScript, isHinglish);
    }
    if (intent === "list_all") {
      return this.buildAllSchemesDirectory(isHindiScript, isHinglish);
    }
    if (intent === "range_filter") {
      return this.buildRangeFilterResponse(query, isHindiScript, isHinglish);
    }
    if (intent === "personal_eligibility") {
      return this.buildPersonalEligibilityResponse(profile, isHindiScript, isHinglish);
    }
    const otherStateMentioned = INDIAN_STATES_OTHER.find((st) => new RegExp(`\\b${st}\\b`, "i").test(query));
    if (otherStateMentioned && !scored.some((s) => s.directMatch)) {
      return this.buildOtherStateResponse(otherStateMentioned, isHindiScript, isHinglish);
    }

    if (intent === "out_of_scope") {
      return this.buildOutOfScopeResponse(query, isHindiScript, isHinglish);
    }

    const wantsOther = /\b(other|another|else|different|more|second|next|dusri|aur)\b/i.test(query);
    let activeSchemes: SchemeDetail[] = scored.map((s) => s.scheme);

    if (activeSchemes.length === 0) {
      activeSchemes = historySchemes;
    } else if (wantsOther && historySchemes[0] && activeSchemes[0]?.id === historySchemes[0].id && activeSchemes.length > 1) {
      activeSchemes = activeSchemes.slice(1);
    }

    const topScheme = activeSchemes[0] || this.schemes[0]!;
    const secondaryScheme =
      activeSchemes.find((s) => s.id !== topScheme.id) ||
      historySchemes.find((s) => s.id !== topScheme.id) ||
      this.schemes.find((s) => s.id !== topScheme.id)!;

    let content = "";
    let citationsSchemes: SchemeDetail[] = [topScheme];
    let suggestions: string[] = [];

    switch (intent) {
      case "compare": {
        const compareSet = [topScheme, secondaryScheme];
        citationsSchemes = compareSet;
        content = this.formatComparison(topScheme, secondaryScheme, isHindiScript, isHinglish);
        suggestions = [
          `Documents required for ${topScheme.shortName}`,
          `How to apply for ${secondaryScheme.shortName}?`,
          `Which scheme am I eligible for based on my profile?`
        ];
        break;
      }

      case "documents": {
        content = this.formatDocumentChecklist(topScheme, isHindiScript, isHinglish);
        suggestions = [
          `How do I apply for ${topScheme.shortName}?`,
          `What is the eligibility criteria for ${topScheme.shortName}?`,
          `Compare ${topScheme.shortName} with ${secondaryScheme.shortName}`
        ];
        break;
      }

      case "application": {
        content = this.formatApplicationGuide(topScheme, isHindiScript, isHinglish);
        suggestions = [
          `Documents required for ${topScheme.shortName}`,
          `What is the eligibility for ${topScheme.shortName}?`,
          `Calculate funding / subsidy for ₹15 Lakhs`
        ];
        break;
      }

      case "eligibility_criteria": {
        content = this.formatEligibilityCriteria(topScheme, profile, isHindiScript, isHinglish);
        suggestions = [
          `What documents are needed for ${topScheme.shortName}?`,
          `How to apply for ${topScheme.shortName}?`,
          `Check all schemes matching my profile`
        ];
        break;
      }

      case "financial_calc": {
        content = this.formatFinancialBreakdown(topScheme, query, isHindiScript, isHinglish);
        suggestions = [
          `Documents required for ${topScheme.shortName}`,
          `Is collateral needed for ${topScheme.shortName}?`,
          `How to apply on ${topScheme.portalSource || "official portal"}?`
        ];
        break;
      }

      case "collateral_interest": {
        citationsSchemes = activeSchemes.slice(0, 2);
        content = this.formatCollateralAndInterest(topScheme, activeSchemes.slice(0, 3), isHindiScript, isHinglish);
        suggestions = [
          `How to apply for ${topScheme.shortName}?`,
          `Compare ${topScheme.shortName} and ${secondaryScheme.shortName}`,
          `Calculate financing for ₹10 Lakhs`
        ];
        break;
      }

      case "benefits": {
        content = this.formatBenefitsBreakdown(topScheme, isHindiScript, isHinglish);
        suggestions = [
          `Who is eligible for ${topScheme.shortName}?`,
          `Documents required for ${topScheme.shortName}`,
          `Compare ${topScheme.shortName} vs ${secondaryScheme.shortName}`
        ];
        break;
      }

      case "category_discovery": {
        const shortlist = activeSchemes.slice(0, 4);
        citationsSchemes = shortlist.slice(0, 2);
        content = this.formatCategoryDiscovery(query, shortlist, isHindiScript, isHinglish);
        suggestions = [
          `Tell me more about ${shortlist[0]?.shortName || "PMEGP"}`,
          shortlist[1] ? `Compare ${shortlist[0]?.shortName} and ${shortlist[1]?.shortName}` : "Compare top two schemes",
          `Which schemes am I eligible for?`
        ];
        break;
      }

      case "scheme_overview":
      default: {
        citationsSchemes = activeSchemes.slice(0, 2);
        content = this.formatSchemeOverview(topScheme, activeSchemes.slice(1, 3), isHindiScript, isHinglish);
        suggestions = [
          `What is the eligibility criteria for ${topScheme.shortName}?`,
          `Documents required for ${topScheme.shortName}`,
          `How to apply for ${topScheme.shortName}?`
        ];
        break;
      }
    }

    const citations = citationsSchemes.map((s) => ({
      schemeId: s.id,
      schemeName: s.schemeName,
      slug: s.slug,
      excerpt: `${s.summary} (Official Portal: ${s.portalSource || "Gov Portal"})`
    }));

    return {
      id: "msg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      citations,
      suggestions
    };
  }

  // ─── Specialized Response Formatters ──────────────────────────────────────

  private buildGreetingResponse(
    isHindi: boolean,
    isHinglish: boolean,
    profile?: Partial<EntrepreneurProfile>
  ): ChatMessage {
    const name = profile?.fullName ? ` ${profile.fullName}` : "";
    let content = "";
    let suggestions: string[] = [];

    if (isHindi) {
      content = `### 🙏 नमस्ते${name}! मैं नीति साथी (NITI Saathi) हूँ
मैं आपका AI सरकारी योजना एवं सब्सिडी सलाहकार हूँ। आप मुझसे किसी भी योजना की **पात्रता, दस्तावेज़, ब्याज दर, सब्सिडी गणना, या दो योजनाओं की तुलना** पूछ सकते हैं।

### 💡 उदाहरण प्रश्न:
- मेरी प्रोफ़ाइल के अनुसार मैं किन योजनाओं के लिए पात्र हूँ?
- PMEGP और MUDRA लोन में क्या अंतर है?
- ₹20 लाख के प्रोजेक्ट पर कितनी सब्सिडी मिलेगी?`;
      suggestions = [
        "मेरी प्रोफ़ाइल के अनुसार कौन सी योजनाएं मिलेंगी?",
        "PMEGP और MUDRA की तुलना करें",
        "महिला उद्यमियों के लिए सबसे अच्छी योजनाएं"
      ];
    } else if (isHinglish) {
      content = `### 🙏 Namaste${name}! Main hoon NITI Saathi
Main aapka personal Government Scheme & Subsidy Advisor hoon! Aap mujhse kisi bhi scheme ki **eligibility, documents, interest/collateral, comparison, ya exact subsidy calculation** pooch sakte hain.

### 💡 Aap ye pooch sakte hain:
- Meri profile ke hisaab se main kin schemes ke liye eligible hoon?
- PMEGP aur Mudra loan me kya difference hai?
- ₹15 Lakh budget par kitni subsidy milegi?`;
      suggestions = [
        "Meri profile ke hisaab se kaunsi schemes milengi?",
        "Compare PMEGP and Mudra loan",
        "Collateral-free loans bina guarantee ke kaunse hain?"
      ];
    } else {
      content = `### 🙏 Namaste${name}! I am NITI Saathi
Your personal AI Government Scheme & Subsidy Advisor. Ask me specific questions — I can check your personal eligibility, compare schemes side-by-side, calculate subsidies, list required documents, or explain collateral and interest rules.

### 💡 Try asking something specific:
- *"Which schemes am I eligible for based on my profile?"*
- *"Compare PMEGP vs Mudra loan"*
- *"Calculate subsidy for a ₹15 Lakh manufacturing unit"*
- *"What documents are required for PM Vishwakarma?"*`;
      suggestions = [
        "Which schemes am I eligible for based on my profile?",
        "Compare PMEGP vs Mudra loan",
        "Which schemes offer collateral-free loans?"
      ];
    }

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      suggestions
    };
  }

  private buildGratitudeResponse(isHindi: boolean, isHinglish: boolean): ChatMessage {
    const content = isHindi
      ? `### 😊 आपका स्वागत है!
यदि आपको आवेदन प्रक्रिया, DPR तैयार करने, या किसी अन्य सरकारी योजना के बारे में पूछना हो, तो बेझिझक पूछें। आपके व्यवसाय के लिए शुभकामनाएँ!`
      : isHinglish
        ? `### 😊 You're welcome!
Agar aapko application link, DPR, ya kisi aur scheme ke baare me poochhna ho toh zaroor batayein. Best of luck for your business! 🚀`
        : `### 😊 You're welcome!
Feel free to ask anytime if you need help comparing schemes, preparing your DPR, checking eligibility, or finding direct official portals. Wishing you great success with your venture!`;

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      suggestions: [
        `List all ${this.schemes.length} verified schemes`,
        "What are the latest 2026 schemes?",
        "Compare CGTMSE and Mudra"
      ]
    };
  }

  private buildIdentityResponse(isHindi: boolean, isHinglish: boolean): ChatMessage {
    const content = isHindi
      ? `### 🤖 नीति साथी (NITI Saathi) के बारे में
मैं **NITI AI (SIH #92)** का स्व-होस्टेड, गोपनीयता-सुरक्षित बहुभाषी सलाहकार हूँ।
- **${this.schemes.length} सत्यापित केंद्रीय और राज्य योजनाएँ:** PMEGP, Stand-Up India, PM MUDRA, CGTMSE, PM Vishwakarma, SISFS, PMFME, ZED, NSSH, MCGS-MSME, ONDC TEAM और 5 राज्य नीतियाँ।
- **पारदर्शी नियम-आधारित मूल्यांकन:** बिना किसी अनुमान या गलत जानकारी के आधिकारिक राजपत्रों से उत्तर।`
      : isHinglish
        ? `### 🤖 NITI Saathi ke baare me
Main **NITI AI (SIH #92)** ka self-hosted, privacy-preserving AI Scheme Advisor hoon.
- **${this.schemes.length} Verified Central & State Schemes:** PMEGP, Mudra, Stand-Up India, CGTMSE, MCGS-MSME, ONDC TEAM, RAMP, CGSS, PM Surya Ghar aur state MSME policies.
- **Zero Hallucination:** Saare answers official gazettes aur portals se verified hain.`
        : `### 🤖 About NITI Saathi (NITI AI Advisor)
I am a **100% self-hosted, privacy-preserving AI scheme advisor** built for **SIH Problem Statement #92** with **live scheme sync**.

**What I can do for you:**
1. **Personal Eligibility Audit:** Evaluate your profile (age, gender, category, state, funding need) against **${this.schemes.length} live-synced Central & State schemes**.
2. **Side-by-Side Comparisons:** Compare loans, subsidies, and collateral rules between any two schemes.
3. **Subsidy & Tier Calculations:** Estimate government grant vs. bank loan for your budget.
4. **Documents & Application Walkthroughs:** Give exact checklists and verified official portal links (JanSamarth, KVIC, StandUpMitra, Startup India).`;

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      suggestions: [
        "List all schemes in the database",
        "Which schemes am I eligible for?",
        "Compare PMEGP and Stand-Up India"
      ]
    };
  }

  private buildLatestSchemesResponse(isHindi: boolean, isHinglish: boolean): ChatMessage {
    const { schemes, bulletins, lastSyncedAt } = useSchemesStore.getState();
    const latest = [...schemes]
      .sort((a, b) => (b.lastVerifiedAt || "").localeCompare(a.lastVerifiedAt || ""))
      .slice(0, 5);
    const syncLabel = lastSyncedAt
      ? new Date(lastSyncedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
      : "Live Feed Active";

    const bulletinSection = bulletins.length > 0
      ? `\n\n### 📰 Live Policy Bulletins\n${bulletins.slice(0, 3).map((b) => `- **${b.title}** (*${b.source}*): ${b.summary}`).join("\n")}`
      : "";

    const header = isHindi
      ? `### ⚡ नवीनतम रीयल-टाइम सिंक की गई सरकारी योजनाएँ`
      : isHinglish
        ? `### ⚡ Latest Real-Time Synced Government Schemes`
        : `### ⚡ Latest Real-Time Synced Government Schemes`;

    const content = `${header}
*Last Synced:* **${syncLabel}** • *Total Verified Schemes:* **${schemes.length}**

${latest.map((s, idx) => `${idx + 1}. **${s.schemeName} (${s.shortName})** — *${s.liveStatusText || "Active"}*\n   - ${s.summary}\n   - **Max Support:** Up to ₹${(s.fundingRange?.max || 0).toLocaleString("en-IN")} | [Apply](${s.applicationUrl})`).join("\n")}${bulletinSection}`;

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      citations: latest.slice(0, 2).map((s) => ({
        schemeId: s.id,
        schemeName: s.schemeName,
        slug: s.slug,
        excerpt: `${s.summary} (Verified: ${s.lastVerifiedAt})`
      })),
      suggestions: [
        `Tell me about ${latest[0]?.shortName || "MCGS-MSME"}`,
        `Documents required for ${latest[1]?.shortName || "MSME TEAM (ONDC)"}`,
        "Which schemes am I eligible for based on my profile?"
      ]
    };
  }

  private buildAllSchemesDirectory(isHindi: boolean, isHinglish: boolean): ChatMessage {
    const central = this.schemes.filter((s) => s.governmentLevel === "central");
    const state = this.schemes.filter((s) => s.governmentLevel === "state");

    const formatRow = (s: SchemeDetail) => {
      const maxF = s.fundingRange?.max ? `₹${s.fundingRange.max.toLocaleString("en-IN")}` : "Varies";
      const sub = s.subsidyPercentage ? `${s.subsidyPercentage}%` : "Collateral-Free / Credit";
      return `| **${s.shortName}** | ${s.sector || "General"} | Up to ${maxF} | ${sub} |`;
    };

    const intro = isHindi
      ? `### 📚 सभी ${this.schemes.length} सत्यापित सरकारी योजनाएँ`
      : isHinglish
        ? `### 📚 Sabhi ${this.schemes.length} Verified Government Schemes`
        : `### 📚 Complete Directory (${this.schemes.length} Verified Schemes)`;

    const content = `${intro}

#### 🇮🇳 Central Government Schemes (${central.length})
| Scheme | Sector / Focus | Max Support | Subsidy / Key Perk |
| :--- | :--- | :--- | :--- |
${central.map(formatRow).join("\n")}

#### 🏛️ State MSME & Startup Policies (${state.length})
| Scheme | Focus | Max Support | Subsidy / Key Perk |
| :--- | :--- | :--- | :--- |
${state.map(formatRow).join("\n")}

*Ask me about any scheme above (e.g., "Tell me about CGTMSE" or "Compare PMEGP vs PMFME")!*`;

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      suggestions: [
        "Which schemes am I eligible for?",
        "Tell me about PM Vishwakarma",
        "Compare PMEGP and CGTMSE"
      ]
    };
  }

  private parseMonetaryValues(query: string): number[] {
    const values: number[] = [];
    const regex = /(\d[\d,]*(?:\.\d+)?)\s*(crore|cr|lakh|lakhs|lac|lacs|l|k)?\b/gi;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(query)) !== null) {
      const rawNum = parseFloat((match[1] || "0").replace(/,/g, ""));
      if (!Number.isFinite(rawNum) || rawNum <= 0) continue;

      const unit = (match[2] || "").toLowerCase();
      let amount = rawNum;
      if (unit === "crore" || unit === "cr") {
        amount = rawNum * 10000000;
      } else if (unit === "lakh" || unit === "lakhs" || unit === "lac" || unit === "lacs" || unit === "l") {
        amount = rawNum * 100000;
      } else if (unit === "k") {
        amount = rawNum * 1000;
      } else if (rawNum < 1000) {
        continue; // ignore small non-monetary numbers without units
      }
      values.push(Math.round(amount));
    }

    return values;
  }

  private buildRangeFilterResponse(
    query: string,
    isHindi: boolean,
    isHinglish: boolean
  ): ChatMessage {
    const q = query.toLowerCase();
    const nums = this.parseMonetaryValues(query);

    let minReq = 0;
    let maxReq = Number.MAX_SAFE_INTEGER;

    if (nums.length >= 2) {
      minReq = Math.min(nums[0]!, nums[1]!);
      maxReq = Math.max(nums[0]!, nums[1]!);
    } else if (nums.length === 1) {
      const val = nums[0]!;
      if (/\b(above|over|more than|greater than|minimum|min)\b/i.test(q)) {
        minReq = val;
      } else if (/\b(under|below|less than|upto|up to|max|maximum|within)\b/i.test(q)) {
        maxReq = val;
      } else {
        // Single target amount: find schemes whose range covers it
        minReq = val;
        maxReq = val;
      }
    }

    const matches = this.schemes
      .filter((s) => {
        if (!s.fundingRange) return false;
        return s.fundingRange.max >= minReq && s.fundingRange.min <= maxReq;
      })
      .sort((a, b) => {
        // Prefer schemes whose max is closest to the requested range
        const diffA = Math.abs((a.fundingRange?.max || 0) - (maxReq < Number.MAX_SAFE_INTEGER ? maxReq : minReq));
        const diffB = Math.abs((b.fundingRange?.max || 0) - (maxReq < Number.MAX_SAFE_INTEGER ? maxReq : minReq));
        return diffA - diffB;
      });

    const rangeLabel =
      maxReq < Number.MAX_SAFE_INTEGER && minReq > 0 && minReq !== maxReq
        ? `₹${minReq.toLocaleString("en-IN")} – ₹${maxReq.toLocaleString("en-IN")}`
        : maxReq < Number.MAX_SAFE_INTEGER && minReq === 0
          ? `Up to ₹${maxReq.toLocaleString("en-IN")}`
          : minReq > 0 && maxReq === Number.MAX_SAFE_INTEGER
            ? `₹${minReq.toLocaleString("en-IN")}+`
            : `₹${minReq.toLocaleString("en-IN")}`;

    if (matches.length === 0) {
      const noMatch = isHindi
        ? `### 🔍 ${rangeLabel} दायरे में कोई योजना नहीं मिली\nकृपया थोड़ा बड़ा या छोटा बजट दायरा आज़माएँ।`
        : `### 🔍 No schemes found in the ${rangeLabel} range\nTry adjusting your funding range or type **"List all schemes"** to see all ${this.schemes.length} verified schemes.`;

      return {
        id: "msg-" + Date.now(),
        role: "assistant",
        content: noMatch,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        suggestions: [
          `List all ${this.schemes.length} verified schemes`,
          "Schemes between 10 lakh and 1 crore",
          "Which schemes am I eligible for?"
        ]
      };
    }

    const title = isHindi
      ? `### 💰 ${rangeLabel} के दायरे में आने वाली योजनाएँ (${matches.length})`
      : isHinglish
        ? `### 💰 ${rangeLabel} Range me Available Schemes (${matches.length})`
        : `### 💰 Schemes Supporting ${rangeLabel} (${matches.length} Found)`;

    const rows = matches
      .slice(0, 8)
      .map((s) => {
        const minF = (s.fundingRange?.min || 0).toLocaleString("en-IN");
        const maxF = (s.fundingRange?.max || 0).toLocaleString("en-IN");
        const sub = s.subsidyPercentage ? `${s.subsidyPercentage}% Subsidy` : "Credit / Guarantee";
        return `| **${s.shortName}** | ₹${minF} – ₹${maxF} | ${sub} | [${s.portalSource || "Portal"}](${s.applicationUrl}) |`;
      })
      .join("\n");

    const top = matches[0]!;
    const second = matches[1];

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content: `${title}

| Scheme | Funding Range | Subsidy / Support | Official Portal |
| :--- | :--- | :--- | :--- |
${rows}

*Ask about any scheme above for eligibility criteria, required documents, or side-by-side comparison!*`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      citations: matches.slice(0, 2).map((s) => ({
        schemeId: s.id,
        schemeName: s.schemeName,
        slug: s.slug,
        excerpt: `Funding: ₹${(s.fundingRange?.min || 0).toLocaleString("en-IN")} – ₹${(s.fundingRange?.max || 0).toLocaleString("en-IN")} (${s.summary})`
      })),
      suggestions: [
        `Tell me about ${top.shortName}`,
        second ? `Compare ${top.shortName} and ${second.shortName}` : `Documents required for ${top.shortName}`,
        `How to apply for ${top.shortName}?`
      ]
    };
  }

  private buildPersonalEligibilityResponse(
    profile: Partial<EntrepreneurProfile> | undefined,
    isHindi: boolean,
    isHinglish: boolean
  ): ChatMessage {
    if (!profile || (!profile.businessName && !profile.location?.state && !profile.sector)) {
      const msg = isHindi
        ? `### 📋 व्यक्तिगत पात्रता जांच
आपकी प्रोफ़ाइल अभी पूरी तरह भरी नहीं हुई है। कृपया पहले **Onboarding** या **Profile** पेज में अपना राज्य, आयु, श्रेणी, व्यवसाय चरण और अपेक्षित बजट दर्ज करें — या मुझे चैट में बताएं (जैसे: *"मैं मध्य प्रदेश से महिला उद्यमी हूँ और ₹10 लाख का लोन चाहिए"*)।`
        : `### 📋 Personal Eligibility Check
I don't see a completed business profile yet. You can either update your **Profile** page or tell me right here in chat — for example:
- *"I am a female entrepreneur in Madhya Pradesh needing ₹10 Lakhs for manufacturing"*
- *"SC category startup founder in Bengaluru looking for a seed grant"*`;

      return {
        id: "msg-" + Date.now(),
        role: "assistant",
        content: msg,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        suggestions: [
          "Schemes for women in manufacturing needing ₹10 Lakhs",
          "Best collateral-free schemes for a small retail shop",
          "List all 14 verified schemes"
        ]
      };
    }

    const ranked = getRecommendedSchemes(profile);
    const eligible = ranked.filter((r) => r.isEligible).slice(0, 5);
    const ineligible = ranked.filter((r) => !r.isEligible).slice(0, 2);

    const profileSummary = [
      profile.location?.state ? `**State:** ${profile.location.state}` : null,
      profile.businessStage ? `**Stage:** ${profile.businessStage}` : null,
      profile.socialCategory ? `**Category:** ${profile.socialCategory.toUpperCase()}` : null,
      profile.fundingRequired ? `**Funding Need:** ₹${profile.fundingRequired.toLocaleString("en-IN")}` : null,
    ].filter(Boolean).join(" • ");

    const header = isHindi
      ? `### 🎯 आपकी प्रोफ़ाइल के अनुसार सर्वोत्तम योजनाएँ`
      : isHinglish
        ? `### 🎯 Aapki Profile ke hisaab se Top Eligible Schemes`
        : `### 🎯 Top Eligible Schemes Based on Your Profile`;

    const eligibleLines = eligible.map(
      (r, idx) =>
        `${idx + 1}. **${r.scheme.shortName}** — **${r.matchScore}% Match**\n   - *Why you qualify:* ${r.matchReasons.slice(0, 2).join(" ")}\n   - *Support:* Up to ₹${(r.scheme.fundingRange?.max || 0).toLocaleString("en-IN")}${r.scheme.subsidyPercentage ? ` (${r.scheme.subsidyPercentage}% subsidy)` : ""}`
    ).join("\n");

    const ineligibleNote = ineligible.length > 0
      ? `\n\n### ⚠️ Schemes Not Matching Your Current Profile\n${ineligible.map((r) => `- **${r.scheme.shortName}**: ${r.disqualificationReasons[0] || "Criteria mismatch."}`).join("\n")}`
      : "";

    const content = `${header}
${profileSummary ? `${profileSummary}\n\n` : ""}${eligibleLines}${ineligibleNote}

*Click a suggestion below to inspect documents or apply for any matched scheme.*`;

    const top = eligible[0]?.scheme || this.schemes[0]!;
    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      citations: eligible.slice(0, 2).map((e) => ({
        schemeId: e.scheme.id,
        schemeName: e.scheme.schemeName,
        slug: e.scheme.slug,
        excerpt: `${e.matchScore}% profile match — ${e.scheme.summary}`
      })),
      suggestions: [
        `Documents required for ${top.shortName}`,
        `How to apply for ${top.shortName}?`,
        eligible[1] ? `Compare ${top.shortName} vs ${eligible[1].scheme.shortName}` : "List all schemes"
      ]
    };
  }

  private buildOtherStateResponse(
    stateName: string,
    isHindi: boolean,
    isHinglish: boolean
  ): ChatMessage {
    const titleState = stateName.replace(/\b\w/g, (c) => c.toUpperCase());
    const centralTop = this.schemes.filter((s) => s.governmentLevel === "central").slice(0, 4);

    const content = isHindi
      ? `### 🏛️ ${titleState} के लिए योजनाएँ
हमारे राज्य-विशिष्ट डेटाबेस में अभी MP, महाराष्ट्र, उत्तर प्रदेश, तमिलनाडु और कर्नाटक की नीतियाँ शामिल हैं — **लेकिन सभी 9 केंद्रीय सरकारी योजनाएँ ${titleState} में भी पूरी तरह लागू होती हैं:**

${centralTop.map((s) => `- **${s.shortName}**: ${s.summary}`).join("\n")}`
      : isHinglish
        ? `### 🏛️ ${titleState} ke liye Available Schemes
Hamare state-policy database me abhi MP, Maharashtra, UP, Tamil Nadu aur Karnataka listed hain, **lekin sabhi 9 Central Government schemes ${titleState} me bhi 100% applicable hain:**

${centralTop.map((s) => `- **${s.shortName}**: ${s.summary}`).join("\n")}`
        : `### 🏛️ Schemes Applicable in ${titleState}
Our state-specific catalog currently tracks MP, Maharashtra, UP, Tamil Nadu, and Karnataka policies — however, **all 9 Central Government schemes apply nationwide in ${titleState}**:

${centralTop.map((s) => `- **${s.shortName}** (${s.portalSource}): ${s.summary}`).join("\n")}

*Would you like eligibility details or documents for any of these central schemes in ${titleState}?*`;

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      citations: centralTop.slice(0, 2).map((s) => ({
        schemeId: s.id,
        schemeName: s.schemeName,
        slug: s.slug,
        excerpt: `${s.summary} (Nationwide in ${titleState})`
      })),
      suggestions: [
        `Eligibility criteria for ${centralTop[0]!.shortName}`,
        `Compare PMEGP and Mudra loan`,
        `How to apply on JanSamarth?`
      ]
    };
  }

  private buildOutOfScopeResponse(
    query: string,
    isHindi: boolean,
    isHinglish: boolean
  ): ChatMessage {
    const content = isHindi
      ? `### 🤔 क्षमा करें, मैं इस प्रश्न के लिए निश्चित नहीं हूँ
आपका प्रश्न *"${query}"* भारतीय सरकारी MSME/स्टार्टअप योजनाओं से मेल नहीं खा रहा है। मैं केवल **सरकारी ऋण, सब्सिडी, पात्रता, दस्तावेज़ और आवेदन प्रक्रिया** में सहायता कर सकता हूँ।`
      : isHinglish
        ? `### 🤔 Is sawal ke liye mere paas verified scheme match nahi mila
Aapne poocha: *"${query}"* — main sirf Indian Government business schemes, subsidies, collateral-free loans, aur eligibility me help karta hoon.`
        : `### 🤔 I couldn't match "${query}" to a specific government scheme
I specialize in **Indian Government MSME, Startup, and Entrepreneurship Schemes** (loans, subsidies, eligibility, documents, and portals).

Try asking about:
- A specific scheme (**PMEGP, MUDRA, Stand-Up India, CGTMSE, PM Vishwakarma, SISFS, PMFME, ZED**)
- A business type (**food processing, manufacturing, tech startup, artisan, retail shop**)
- A goal (**collateral-free loan, 35% subsidy, women entrepreneur grant, state policy**)`;

    return {
      id: "msg-" + Date.now(),
      role: "assistant",
      content,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      suggestions: [
        `List all ${this.schemes.length} verified schemes`,
        "Which schemes am I eligible for?",
        "Best collateral-free loan for small business"
      ]
    };
  }

  private formatComparison(
    a: SchemeDetail,
    b: SchemeDetail,
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const rangeA = a.fundingRange ? `₹${a.fundingRange.min.toLocaleString("en-IN")} – ₹${a.fundingRange.max.toLocaleString("en-IN")}` : "Varies";
    const rangeB = b.fundingRange ? `₹${b.fundingRange.min.toLocaleString("en-IN")} – ₹${b.fundingRange.max.toLocaleString("en-IN")}` : "Varies";
    const subA = a.subsidyPercentage ? `${a.subsidyPercentage}%` : "No direct % subsidy (Credit / Guarantee)";
    const subB = b.subsidyPercentage ? `${b.subsidyPercentage}%` : "No direct % subsidy (Credit / Guarantee)";
    const statesA = a.eligibilityCriteria.statesApplicable?.includes("all") ? "All India" : a.eligibilityCriteria.statesApplicable?.join(", ") || "All India";
    const statesB = b.eligibilityCriteria.statesApplicable?.includes("all") ? "All India" : b.eligibilityCriteria.statesApplicable?.join(", ") || "All India";
    const stagesA = a.eligibilityCriteria.allowedBusinessStages?.join(", ") || "All stages";
    const stagesB = b.eligibilityCriteria.allowedBusinessStages?.join(", ") || "All stages";

    const title = isHindi
      ? `### ⚖️ ${a.shortName} बनाम ${b.shortName} — तुलनात्मक विश्लेषण`
      : isHinglish
        ? `### ⚖️ ${a.shortName} vs ${b.shortName} — Side-by-Side Comparison`
        : `### ⚖️ ${a.shortName} vs ${b.shortName} — Side-by-Side Comparison`;

    const advice = isHindi
      ? `### 💡 किसे चुनें?\n- **${a.shortName}** चुनें यदि आपका मुख्य लक्ष्य **${a.sector}** (${subA}) है।\n- **${b.shortName}** चुनें यदि आप **${b.sector}** (${subB}) चाहते हैं।`
      : isHinglish
        ? `### 💡 Kaunsi Scheme Chunein?\n- **${a.shortName}** best hai agar focus **${a.sector}** (${subA}) par hai.\n- **${b.shortName}** best hai agar aapko **${b.sector}** (${subB}) chahiye.`
        : `### 💡 Which One Should You Choose?\n- Choose **${a.shortName}** if you fit **${a.sector}** (${subA}).\n- Choose **${b.shortName}** if your priority is **${b.sector}** (${subB}).`;

    return `${title}

| Parameter | **${a.shortName}** | **${b.shortName}** |
| :--- | :--- | :--- |
| **Ministry / Level** | ${a.governmentLevel.toUpperCase()} (${a.ministry}) | ${b.governmentLevel.toUpperCase()} (${b.ministry}) |
| **Funding Range** | ${rangeA} | ${rangeB} |
| **Subsidy / Benefit** | ${subA} | ${subB} |
| **Target Sector** | ${a.sector || "Multi-sector"} | ${b.sector || "Multi-sector"} |
| **Business Stage** | ${stagesA} | ${stagesB} |
| **Geography** | ${statesA} | ${statesB} |
| **Official Portal** | ${a.portalSource || "Gov Portal"} | ${b.portalSource || "Gov Portal"} |

${advice}`;
  }

  private formatCategoryDiscovery(
    query: string,
    shortlist: SchemeDetail[],
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const title = isHindi
      ? `### 🔍 "${query}" के लिए सर्वोत्तम सरकारी योजनाएँ`
      : isHinglish
        ? `### 🔍 "${query}" ke liye Top Matching Schemes`
        : `### 🔍 Top Matching Schemes for Your Query`;

    const cards = shortlist
      .map((s, idx) => {
        const maxF = s.fundingRange?.max ? `₹${s.fundingRange.max.toLocaleString("en-IN")}` : "Varies";
        const sub = s.subsidyPercentage ? `${s.subsidyPercentage}% Subsidy` : "Credit / Guarantee Support";
        return `#### ${idx + 1}. ${s.schemeName} (${s.shortName})
- **Summary:** ${s.summary}
- **Support & Subsidy:** Up to ${maxF} • **${sub}**
- **Portal:** [${s.portalSource || "Official Portal"}](${s.applicationUrl})`;
      })
      .join("\n\n");

    const footer = isHindi
      ? `*इनमें से किसी भी योजना के दस्तावेज़, पात्रता या तुलना देखने के लिए उसका नाम पूछें।*`
      : isHinglish
        ? `*Inme se kisi bhi scheme ke documents, eligibility, ya comparison ke liye uska naam poochhein!*`
        : `*Ask me for documents, eligibility criteria, or a comparison between any of the schemes above!*`;

    return `${title}

${cards}

${footer}`;
  }

  private formatSchemeOverview(
    top: SchemeDetail,
    alternatives: SchemeDetail[],
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const minFunding = (top.fundingRange?.min || 50000).toLocaleString("en-IN");
    const maxFunding = (top.fundingRange?.max || 5000000).toLocaleString("en-IN");
    const subsidy = top.subsidyPercentage
      ? `${top.subsidyPercentage}% Subsidy / Assistance`
      : "Collateral-Free / Credit Guarantee Support";

    if (isHindi) {
      return `## ${top.schemeName} (${top.shortName})
${top.description}

---

### 💰 मुख्य वित्तीय विवरण
- **वित्तीय सहायता दायरा:** ₹${minFunding} से ₹${maxFunding} तक
- **सब्सिडी / सहायता:** ${subsidy}
- **मंत्रालय / एजेंसी:** ${top.ministry} (${top.implementingAgency})
- **पोर्टल:** ${top.portalSource || "आधिकारिक सरकारी पोर्टल"}
- **स्थिति:** 🟢 ${top.liveStatusText || "सक्रिय"}

### 🚀 प्रमुख लाभ
${top.benefitsSummary.map((b) => `- ${b}`).join("\n")}

${alternatives.length > 0 ? `### 🔍 संबंधित अन्य विकल्प\n${alternatives.map((a) => `- **${a.shortName}**: ${a.summary}`).join("\n")}\n` : ""}
🔗 **आधिकारिक पोर्टल:** [ऑनलाइन आवेदन पोर्टल खोलें](${top.applicationUrl})`;
    }

    if (isHinglish) {
      return `## ${top.schemeName} (${top.shortName})
${top.description}

---

### 💰 Financial Highlights
- **Loan / Funding Range:** ₹${minFunding} se ₹${maxFunding} tak
- **Govt Support:** ${subsidy}
- **Implementing Agency:** ${top.implementingAgency}
- **Official Source:** ${top.portalSource || "Official Govt Portal"}
- **Status:** 🟢 ${top.liveStatusText || "Active"}

### 🚀 Key Benefits
${top.benefitsSummary.map((b) => `- ${b}`).join("\n")}

${alternatives.length > 0 ? `### 📌 Related Alternatives\n${alternatives.map((a) => `- **${a.shortName}**: ${a.summary}`).join("\n")}\n` : ""}
🔗 **Direct Apply Link:** [Official Portal par Apply Karein](${top.applicationUrl})`;
    }

    return `## ${top.schemeName} (${top.shortName})
${top.description}

---

### 💰 Financial & Institutional Overview
- **Funding Range:** ₹${minFunding} to ₹${maxFunding}
- **Support Type:** ${subsidy}
- **Implementing Agency:** ${top.implementingAgency}
- **Integrated Portal:** ${top.portalSource || "National Portal"}
- **Live Status:** 🟢 ${top.liveStatusText || "Active"}

### 🚀 Key Benefits
${top.benefitsSummary.map((b) => `- ${b}`).join("\n")}

${alternatives.length > 0 ? `### 📌 Related Alternatives\n${alternatives.map((a) => `- **${a.shortName}**: ${a.summary}`).join("\n")}\n` : ""}
🔗 **Official Portal:** [Apply Online via Official Website](${top.applicationUrl})`;
  }

  private formatEligibilityCriteria(
    scheme: SchemeDetail,
    profile: Partial<EntrepreneurProfile> | undefined,
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const c = scheme.eligibilityCriteria;
    const ageText = c.minAge
      ? c.maxAge
        ? `${c.minAge} to ${c.maxAge} years`
        : `${c.minAge}+ years (no upper cap listed)`
      : "18+ years";
    const genderText = c.genderAllowed?.includes("all") ? "All genders eligible" : (c.genderAllowed?.join(", ") || "All");
    const catText = c.socialCategoriesAllowed?.includes("all") ? "All social categories (General/OBC/SC/ST/Minority)" : (c.socialCategoriesAllowed?.join(", ").toUpperCase() || "All");
    const stageText = c.allowedBusinessStages?.includes("all") ? "All stages (Idea to Expansion)" : (c.allowedBusinessStages?.join(", ") || "Starting / Existing");
    const entText = c.allowedEnterpriseTypes?.includes("all") ? "Micro, Small & Medium" : (c.allowedEnterpriseTypes?.join(", ").toUpperCase() || "Micro / Small");
    const stateText = c.statesApplicable?.includes("all") ? "Nationwide (All States & UTs)" : (c.statesApplicable?.join(", ") || "All India");
    const areaText = c.areaTypeAllowed?.includes("all") ? "Both Rural & Urban" : (c.areaTypeAllowed?.join(", ") || "All");
    const turnoverCap = c.maxTurnover ? `Up to ₹${c.maxTurnover.toLocaleString("en-IN")}` : "As per MSME classification";

    let personalEvalNote = "";
    if (profile && (profile.location?.state || profile.age || profile.businessStage)) {
      const check = getRecommendedSchemes(profile).find((r) => r.scheme.id === scheme.id);
      if (check) {
        personalEvalNote = check.isEligible
          ? `\n\n### ✅ Your Profile Check: **${check.matchScore}% Match (Eligible)**\n${check.matchReasons.map((r) => `- ${r}`).join("\n")}`
          : `\n\n### ⚠️ Your Profile Check: **Needs Attention**\n${check.disqualificationReasons.map((r) => `- ${r}`).join("\n")}`;
      }
    }

    const heading = isHindi
      ? `### ✅ ${scheme.shortName} — पात्रता मानदंड (Eligibility Criteria)`
      : isHinglish
        ? `### ✅ ${scheme.shortName} — Eligibility Criteria`
        : `### ✅ Eligibility Criteria for ${scheme.shortName}`;

    return `${heading}

| Criterion | Official Requirement |
| :--- | :--- |
| **Age Limit** | ${ageText} |
| **Gender** | ${genderText} |
| **Social Category** | ${catText} |
| **Business Stage** | ${stageText} |
| **Enterprise Type** | ${entText} |
| **Geography / States** | ${stateText} |
| **Area Type** | ${areaText} |
| **Max Turnover** | ${turnoverCap} |${personalEvalNote}

🔗 **Verify & Apply:** [${scheme.portalSource || "Official Portal"}](${scheme.applicationUrl})`;
  }

  private formatCollateralAndInterest(
    top: SchemeDetail,
    schemes: SchemeDetail[],
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const minF = (top.fundingRange?.min || 10000).toLocaleString("en-IN");
    const maxF = (top.fundingRange?.max || 5000000).toLocaleString("en-IN");

    let specificTerms = "";
    if (top.slug === "pm-mudra") {
      specificTerms = `- **Collateral:** **100% Collateral-Free** (backed by NCGTC).\n- **Tiers:** Shishu (up to ₹50,000), Kishore (₹50,000 – ₹5 Lakhs), Tarun (₹5 Lakhs – ₹10 Lakhs / up to ₹20 Lakhs under Tarun Plus).\n- **Interest Rate:** Competitive MCLR/Repo-linked bank rates (varies by lending bank/MFI).`;
    } else if (top.slug === "cgtmse") {
      specificTerms = `- **Collateral:** **Zero third-party guarantee or property collateral** up to ₹5 Crore.\n- **Guarantee Coverage:** Up to **85%** for Micro Enterprises and Women/SC/ST entrepreneurs (75–80% for others).`;
    } else if (top.slug === "pm-vishwakarma") {
      specificTerms = `- **Collateral:** **100% Collateral-Free** enterprise development loans.\n- **Concessional Interest:** Fixed at **5% per annum** (supported by up to 8% government interest subvention).\n- **Tranches:** ₹1 Lakh (1st tranche, 18 months) + ₹2 Lakh (2nd tranche, 30 months).`;
    } else if (top.slug === "standup-india") {
      specificTerms = `- **Loan Coverage:** Up to **85%** of project cost (minimum 15% margin money).\n- **Collateral / Security:** Backed by primary security or **CGFSI Credit Guarantee**.\n- **Repayment Tenure:** Up to **7 years** with up to **18 months moratorium**.`;
    } else {
      specificTerms = `- **Funding Limit:** ₹${minF} to ₹${maxF}\n- **Key Terms:**\n${top.benefitsSummary.map((b) => `  - ${b}`).join("\n")}`;
    }

    const otherCollateralFree = schemes
      .filter((s) => s.id !== top.id)
      .map((s) => `- **${s.shortName}**: Up to ₹${(s.fundingRange?.max || 0).toLocaleString("en-IN")} (${s.summary})`)
      .join("\n");

    const title = isHindi
      ? `### 🏦 ${top.shortName} — गारंटी, ब्याज दर एवं ऋण शर्तें`
      : isHinglish
        ? `### 🏦 ${top.shortName} — Collateral, Interest Rate & Loan Terms`
        : `### 🏦 Collateral, Interest & Financing Terms — ${top.shortName}`;

    return `${title}

${specificTerms}

${otherCollateralFree ? `### 🔄 Related Financing Options\n${otherCollateralFree}\n` : ""}
🔗 **Official Portal:** [${top.portalSource || "Apply Online"}](${top.applicationUrl})`;
  }

  private formatBenefitsBreakdown(
    scheme: SchemeDetail,
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const title = isHindi
      ? `### 🌟 ${scheme.shortName} के प्रमुख लाभ`
      : isHinglish
        ? `### 🌟 ${scheme.shortName} ke Key Benefits & Advantages`
        : `### 🌟 Key Benefits & Highlights of ${scheme.shortName}`;

    return `${title}
${scheme.summary}

${scheme.benefitsSummary.map((b, i) => `${i + 1}. ${b}`).join("\n")}

- **Implementing Agency:** ${scheme.implementingAgency}
- **Status:** 🟢 ${scheme.liveStatusText || "Active"}

🔗 **Official Website:** [Open ${scheme.portalSource || "Portal"}](${scheme.applicationUrl})`;
  }

  private formatDocumentChecklist(
    scheme: SchemeDetail,
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const docs = scheme.documentsRequired.map((d, i) => `${i + 1}. ${d}`).join("\n");
    const schemeTip =
      scheme.slug === "pmegp" || scheme.slug === "maha-cmegp"
        ? "Obtain vendor machinery quotations with GSTIN for your DPR, and attach a Gram Panchayat rural demarcation letter if claiming the higher rural subsidy."
        : scheme.slug === "sisfs" || scheme.slug === "karnataka-elevate"
          ? "Prepare a crisp pitch deck highlighting innovation/MVP readiness, DPIIT recognition number, and milestone fund utilization plan."
          : scheme.slug === "pm-vishwakarma"
            ? "Keep Aadhaar linked to an active mobile number for biometric e-KYC verification at your nearest CSC center."
            : "Ensure your Udyam Registration certificate, PAN, and last 6 months' bank statements match your business address.";

    if (isHindi) {
      return `### 📄 ${scheme.shortName} के लिए आवश्यक दस्तावेज़
${docs}

### 💡 सुझाव (${scheme.shortName}):
- ${schemeTip}

🔗 **आधिकारिक पोर्टल:** [यहाँ से ऑनलाइन आवेदन करें](${scheme.applicationUrl})`;
    }

    if (isHinglish) {
      return `### 📄 Required Documents Checklist for ${scheme.shortName}
${docs}

### 💡 Pro-Tip for ${scheme.shortName}:
- ${schemeTip}

🔗 **Application Link:** [Official Portal par Apply Karein](${scheme.applicationUrl})`;
    }

    return `### 📄 Required Documents Checklist for ${scheme.shortName}
Keep these documents ready for **${scheme.schemeName}**:

${docs}

### 💡 NITI Saathi Pro-Tip (${scheme.shortName}):
- ${schemeTip}

🔗 **Application Portal:** [Proceed to ${scheme.portalSource || "Official Portal"}](${scheme.applicationUrl})`;
  }

  private formatApplicationGuide(
    scheme: SchemeDetail,
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    const steps = scheme.applicationProcess.map((s, i) => `${i + 1}. ${s}`).join("\n");

    if (isHindi) {
      return `### 🚀 ${scheme.shortName} में आवेदन करने की प्रक्रिया

${steps}

---
- **कार्यान्वयन एजेंसी:** ${scheme.implementingAgency}
- **पोर्टल:** ${scheme.portalSource || "आधिकारिक वेबसाइट"}
- **सीधा लिंक:** [यहाँ क्लिक करके आवेदन करें](${scheme.applicationUrl})`;
    }

    if (isHinglish) {
      return `### 🚀 Step-by-Step Application Guide for ${scheme.shortName}

${steps}

---
- **Implementing Agency:** ${scheme.implementingAgency}
- **Portal:** ${scheme.portalSource || "Official Website"}
- **Direct Link:** [Apply directly online](${scheme.applicationUrl})`;
    }

    return `### 🚀 Step-by-Step Application Guide for ${scheme.shortName}

${steps}

---
- **Implementing Agency:** ${scheme.implementingAgency}
- **Official Portal:** ${scheme.portalSource || "National Portal"}
- **Direct Application Link:** [Submit Online Application](${scheme.applicationUrl})`;
  }

  private formatFinancialBreakdown(
    scheme: SchemeDetail,
    query: string,
    isHindi: boolean,
    isHinglish: boolean
  ): string {
    let amount = Math.min(scheme.fundingRange?.max || 1000000, 1000000);
    const croreMatch = query.match(/(\d+(?:\.\d+)?)\s*(?:crore|cr)\b/i);
    const lakhMatch = query.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs|l)\b/i);
    const kMatch = query.match(/(\d+(?:\.\d+)?)\s*k\b/i);
    const rawMatch = query.match(/(?:₹|rs\.?)\s*(\d[\d,]*)/i) || query.match(/\b(\d[\d,]{3,})\b/);

    if (croreMatch && croreMatch[1]) {
      amount = Math.round(parseFloat(croreMatch[1]) * 10000000);
    } else if (lakhMatch && lakhMatch[1]) {
      amount = Math.round(parseFloat(lakhMatch[1]) * 100000);
    } else if (kMatch && kMatch[1]) {
      amount = Math.round(parseFloat(kMatch[1]) * 1000);
    } else if (rawMatch && rawMatch[1]) {
      const parsed = parseInt(rawMatch[1].replace(/,/g, ""), 10);
      if (parsed >= 5000 && parsed <= 500000000) amount = parsed;
    }

    if (!scheme.subsidyPercentage) {
      const maxCap = scheme.fundingRange?.max || 1000000;
      const capped = Math.min(amount, maxCap);
      const capNote = amount > maxCap
        ? `\n> ⚠️ Note: Your entered budget (₹${amount.toLocaleString("en-IN")}) exceeds ${scheme.shortName}'s cap of **₹${maxCap.toLocaleString("en-IN")}**. Showing max eligible support below.`
        : "";

      if (scheme.slug === "pm-mudra") {
        const tier =
          capped <= 50000 ? "Shishu (up to ₹50,000)"
          : capped <= 500000 ? "Kishore (₹50,000 – ₹5 Lakhs)"
          : "Tarun / Tarun Plus (₹5 Lakhs – ₹20 Lakhs)";
        return `### 💰 ${scheme.shortName} Financing Estimate for ₹${amount.toLocaleString("en-IN")}${capNote}

- **Eligible MUDRA Category:** **${tier}**
- **Sanctionable Collateral-Free Loan:** **₹${capped.toLocaleString("en-IN")}**
- **Collateral Needed:** ₹0 (Backed by NCGTC Guarantee)
- **Subsidy Type:** Credit-guarantee micro loan (no direct capital subsidy; use **PMEGP** or **PMFME** if you want a 25–35% subsidy).

🔗 **Apply Now:** [Open JanSamarth Portal](${scheme.applicationUrl})`;
      }

      if (scheme.slug === "standup-india") {
        const loan85 = Math.round(capped * 0.85);
        const margin15 = capped - loan85;
        return `### 💰 ${scheme.shortName} Composite Loan Breakdown for ₹${amount.toLocaleString("en-IN")}${capNote}

| Component | Share | Amount (₹) |
| :--- | :---: | :--- |
| **Composite Bank Loan** | Up to 85% | ₹${loan85.toLocaleString("en-IN")} |
| **Promoter Margin Money** | Min 15% (can converge with state subsidy) | ₹${margin15.toLocaleString("en-IN")} |
| **Repayment Tenure** | Up to 7 Years | Includes up to 18-month moratorium |

🔗 **Apply Now:** [Open StandUpMitra Portal](${scheme.applicationUrl})`;
      }

      if (scheme.slug === "cgtmse") {
        const coverPct = capped <= 500000 ? 85 : 75;
        const guaranteeAmt = Math.round((capped * coverPct) / 100);
        return `### 💰 ${scheme.shortName} Credit Guarantee Breakdown for ₹${amount.toLocaleString("en-IN")}${capNote}

| Component | Coverage | Amount (₹) |
| :--- | :---: | :--- |
| **Collateral-Free Term / WC Loan** | 100% Bank Credit | ₹${capped.toLocaleString("en-IN")} |
| **CGTMSE Guarantee Cover** | ${coverPct}%–85% (up to 85% for Micro/Women/SC-ST) | ₹${guaranteeAmt.toLocaleString("en-IN")} |
| **Property Collateral Required** | 0% | ₹0 |

🔗 **Apply Now:** [Open CGTMSE Portal](${scheme.applicationUrl})`;
      }

      return `### 💰 ${scheme.shortName} Support Estimate for ₹${amount.toLocaleString("en-IN")}${capNote}

- **Maximum Eligible Support:** Up to **₹${maxCap.toLocaleString("en-IN")}**
- **Key Structure:**
${scheme.benefitsSummary.map((b) => `  - ${b}`).join("\n")}

🔗 **Official Portal:** [Proceed to ${scheme.portalSource || "Portal"}](${scheme.applicationUrl})`;
    }

    const maxEligible = scheme.fundingRange?.max || amount;
    const effectiveCost = Math.min(amount, maxEligible);
    const subsidyPercent = scheme.subsidyPercentage;
    const subsidyAmount = Math.round((effectiveCost * subsidyPercent) / 100);
    const ownContribution = Math.round(effectiveCost * 0.05);
    const bankLoan = effectiveCost - ownContribution;
    const capWarning = amount > maxEligible
      ? `\n> ⚠️ Note: ${scheme.shortName} caps eligible project cost at **₹${maxEligible.toLocaleString("en-IN")}**. Calculations below reflect the maximum eligible ceiling.\n`
      : "";

    if (isHindi) {
      return `### 💰 ${scheme.shortName} सब्सिडी एवं ऋण गणना
यदि आपके व्यवसाय की परियोजना लागत **₹${amount.toLocaleString("en-IN")}** है:${capWarning}

| वित्तीय मद | विवरण | राशि (₹) |
| :--- | :--- | :--- |
| **पात्र परियोजना लागत** | Eligible Project Cost | ₹${effectiveCost.toLocaleString("en-IN")} |
| **सरकारी सब्सिडी** | ${subsidyPercent}% (वापस नहीं करनी) | ₹${subsidyAmount.toLocaleString("en-IN")} |
| **स्वयं का अंशदान** | 5% - 10% Own Contribution | ₹${ownContribution.toLocaleString("en-IN")} |
| **बैंक ऋण** | Term Loan + Working Capital | ₹${bankLoan.toLocaleString("en-IN")} |

🔗 **ऑनलाइन आवेदन करें:** [${scheme.portalSource || "आधिकारिक पोर्टल"}](${scheme.applicationUrl})`;
    }

    if (isHinglish) {
      return `### 💰 ${scheme.shortName} Subsidy & Loan Calculation
Agar aapka business budget **₹${amount.toLocaleString("en-IN")}** hai:${capWarning}

| Financial Head | Percentage | Amount (₹) |
| :--- | :---: | :--- |
| **Eligible Project Cost** | 100% | ₹${effectiveCost.toLocaleString("en-IN")} |
| **Govt Subsidy** | ${subsidyPercent}% (Non-refundable) | ₹${subsidyAmount.toLocaleString("en-IN")} |
| **Your Own Contribution** | 5% - 10% | ₹${ownContribution.toLocaleString("en-IN")} |
| **Bank Loan** | 90% - 95% | ₹${bankLoan.toLocaleString("en-IN")} |

🔗 **Apply Now:** [${scheme.portalSource || "Official Portal"}](${scheme.applicationUrl})`;
    }

    return `### 💰 Estimated Subsidy & Loan Breakdown for ${scheme.shortName}
For a projected enterprise budget of **₹${amount.toLocaleString("en-IN")}**:${capWarning}

| Financing Component | Allocation | Estimated Amount (₹) |
| :--- | :---: | :--- |
| **Eligible Project Cost** | 100% | ₹${effectiveCost.toLocaleString("en-IN")} |
| **Government Subsidy / Grant** | ${subsidyPercent}% (Non-Repayable) | ₹${subsidyAmount.toLocaleString("en-IN")} |
| **Promoter's Own Contribution** | 5% - 10% | ₹${ownContribution.toLocaleString("en-IN")} |
| **Bank Loan** | 90% - 95% | ₹${bankLoan.toLocaleString("en-IN")} |

🔗 **Apply Now:** [Proceed to ${scheme.portalSource || "Official Portal"}](${scheme.applicationUrl})`;
  }
}

export const ragAssistant = new MultilingualRagAssistant();
