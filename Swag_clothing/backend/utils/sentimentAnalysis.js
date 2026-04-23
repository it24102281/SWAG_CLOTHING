// utils/sentimentAnalysis.js
// Rule-based sentiment analyser for review text.
// Architecture: thin wrapper so this can be swapped for an AI/NLP model later
// without touching any controller code.

const POSITIVE_WORDS = [
  'amazing', 'awesome', 'excellent', 'fantastic', 'great', 'love', 'loved',
  'perfect', 'wonderful', 'superb', 'outstanding', 'brilliant', 'best',
  'recommended', 'recommend', 'happy', 'satisfied', 'beautiful', 'stunning',
  'incredible', 'impressive', 'quality', 'premium', 'comfortable', 'worth',
  'good', 'nice', 'pleased', 'delighted', 'thrilled', 'valued', 'stylish',
  'fitted', 'fits', 'soft', 'smooth', 'durable', 'elegant', 'chic', 'trendy',
  'fashionable', 'classy', 'superior', 'solid', 'well made', 'well-made',
  'on time', 'fast delivery', 'quick delivery', 'perfect fit',
];

const NEGATIVE_WORDS = [
  'bad', 'terrible', 'awful', 'horrible', 'worst', 'hate', 'hated',
  'disappointed', 'disappointing', 'poor', 'cheap', 'defective', 'broken',
  'ripped', 'torn', 'damaged', 'shrunk', 'shrank', 'faded', 'bleed', 'bled',
  'uncomfortable', 'too small', 'too large', 'too big', 'wrong size',
  'wrong color', 'not worth', 'waste', 'refund', 'return', 'returned',
  'misleading', 'fake', 'low quality', 'not recommended', 'do not buy',
  'don\'t buy', 'avoid', 'regret', 'scam', 'overpriced', 'delayed',
  'late delivery', 'never arrived', 'missing', 'fell apart', 'peeling',
];

const NEGATION_WORDS = ['not', 'no', 'never', 'isn\'t', "isn't", 'wasn\'t', "wasn't", "didn't", 'didnt', 'don\'t', "don't"];

/**
 * Tokenise text into lowercase words with punctuation stripped.
 */
const tokenise = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/**
 * Score a token array.
 * Returns a numeric score: positive > 0, negative < 0.
 */
const scoreTokens = (tokens) => {
  let score = 0;
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i];
    const prev = tokens[i - 1] || '';
    const isNegated = NEGATION_WORDS.includes(prev);

    if (POSITIVE_WORDS.includes(word)) {
      score += isNegated ? -1.5 : 1;
    } else if (NEGATIVE_WORDS.includes(word)) {
      score += isNegated ? 1.5 : -1;
    }
  }
  // Also check two-word phrases
  for (let i = 0; i < tokens.length - 1; i++) {
    const bi = `${tokens[i]} ${tokens[i + 1]}`;
    if (POSITIVE_WORDS.includes(bi)) score += 1.5;
    if (NEGATIVE_WORDS.includes(bi)) score -= 1.5;
  }
  return score;
};

/**
 * Map a numeric rating (1-5) to a base score contribution.
 * This blends star rating signals with text analysis.
 */
const ratingBaseScore = (rating) => {
  const r = Number(rating) || 0;
  if (r >= 4) return 2;
  if (r === 3) return 0;
  if (r <= 2) return -2;
  return 0;
};

/**
 * Analyse the sentiment of a review.
 *
 * @param {string}  text   – review text content
 * @param {number}  rating – star rating 1-5 (optional, improves accuracy)
 * @returns {'positive'|'neutral'|'negative'}
 */
const analyseSentiment = (text = '', rating = null) => {
  const cleanText = String(text).trim();
  if (!cleanText) return 'neutral';

  const tokens = tokenise(cleanText);
  let score = scoreTokens(tokens);

  // Blend in rating if provided
  if (rating !== null && rating !== undefined) {
    score += ratingBaseScore(rating);
  }

  if (score > 1) return 'positive';
  if (score < -1) return 'negative';
  return 'neutral';
};

module.exports = { analyseSentiment };
