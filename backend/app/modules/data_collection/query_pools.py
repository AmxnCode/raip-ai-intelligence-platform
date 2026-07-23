# Rotating query pools so "refresh" explores different corners of the web
# each time instead of hammering the same fixed search term.

BRAND_NEWS_QUERIES = [
    "Re'equil skincare",
    "Re'equil haircare",
    "Mamaearth haircare",
    "Minimalist skincare India",
    "Cetaphil India",
    "The Derma Co",
    "WOW Skin Science",
    "Plum skincare India",
    "hairfall shampoo India trends",
    "D2C skincare brand India",
    "Nykaa beauty trends",
    "Indian skincare industry",
]

BRAND_VIDEO_QUERIES = [
    "reequil shampoo review",
    "reequil skincare review",
    "mamaearth hairfall shampoo review",
    "minimalist serum review India",
    "best anti hairfall shampoo India",
    "cetaphil vs reequil",
    "Indian skincare routine 2026",
    "hair fall control shampoo review India",
]

KEYWORD_SEED_PHRASES = [
    "best shampoo for",
    "hair serum for",
    "niacinamide serum for",
    "sunscreen for",
    "anti hairfall",
    "vitamin c serum",
    "dandruff shampoo",
    "korean skincare",
    "hyaluronic acid serum",
    "reequil",
    "onion oil for hair",
    "retinol for",
]

AMAZON_PRODUCT_QUERIES = [
    "reequil shampoo",
    "reequil serum",
    "mamaearth shampoo",
    "minimalist skincare",
    "hairfall control shampoo",
    "anti dandruff shampoo",
]

# Broader category sweeps (not brand-specific) — for R&D/Sales, who care
# about the whole competitive category, not just named-brand mentions.
AMAZON_CATEGORY_QUERIES = [
    "niacinamide serum",
    "hairfall shampoo",
    "sunscreen SPF 50",
    "vitamin c serum face",
    "anti dandruff shampoo",
    "oil free moisturiser",
    "hyaluronic acid serum",
    "hair growth serum",
]
