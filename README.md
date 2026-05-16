# bishop-hot-topic-tracker-skill

OpenClaw Skill for daily multi-platform hot topic tracking: Weibo hot search, Toutiao hot list, Baidu Index rising words, with automatic classification and heat trend analysis.

## Features

- ✅ **Multi-platform support**: Weibo, Toutiao, Baidu Index
- ✅ **Top N topics**: Configurable limit (default Top 20 per platform)
- ✅ **Automatic classification**: Keyword-based classification into 8 categories (tech, entertainment, sports, finance, social, health, politics, education)
- ✅ **Heat trend analysis**: Average heat calculation, heat level distribution, platform comparison, top rising topics
- ✅ **Multiple output formats**: Structured JSON or Markdown report
- ✅ **Built-in reliability**:
  - Empty data fallback (no crash on platform failure)
  - Automatic rate limit retry with exponential backoff
  - Full encoding compatibility (GBK/GB2312/UTF-8 support for Chinese sites)
- ✅ **Cron ready**: Built-in daily schedule (8 AM Shanghai time)

## Installation

### As OpenClaw Skill
1. Install in your OpenClaw skills directory:
```bash
cd ~/.openclaw/skills
git clone https://github.com/your-username/bishop-hot-topic-tracker-skill.git
cd bishop-hot-topic-tracker-skill
npm install
```

2. Enable the skill in your OpenClaw configuration:
```json
{
  "skills": {
    "bishop-hot-topic-tracker": {
      "enabled": true
    }
  }
}
```

### Standalone usage
```bash
git clone https://github.com/your-username/bishop-hot-topic-tracker-skill.git
cd bishop-hot-topic-tracker-skill
npm install
npm start
```

## Configuration

### Optional API Keys (for official API access instead of scraping)
By default the skill uses public web scraping which doesn't require API keys. For higher rate limits and more stable data, you can configure official API keys:

1. Copy `config.example.json` to `config.json`:
```bash
cp config.example.json config.json
```

2. Fill in your API keys:
```json
{
  "weibo": {
    "apiKey": "Your Weibo Open Platform API Key",
    "cookie": "Optional Weibo cookie for higher rate limits"
  },
  "toutiao": {
    "apiKey": "Your Toutiao Open Platform API Key"
  },
  "baidu": {
    "apiKey": "Your Baidu Index API Key",
    "cookie": "Optional Baidu cookie for higher rate limits"
  },
  "proxy": "Optional proxy URL for scraping"
}
```

> **Note**: `config.json` is included in `.gitignore` and will never be committed to the repository.

## Usage

### Skill parameters
| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `platforms` | array | `["weibo", "toutiao", "baidu"]` | List of platforms to fetch |
| `limit` | number | `20` | Number of top topics per platform (1-50) |
| `enableClassification` | boolean | `true` | Enable automatic topic classification |
| `enableTrendAnalysis` | boolean | `true` | Enable heat trend analysis |
| `outputFormat` | string | `json` | Output format: `json` or `markdown` |

### Output structure
```json
{
  "topics": [
    {
      "rank": 1,
      "title": "Topic title",
      "heat": 1234567,
      "url": "https://platform.example.com/topic",
      "platform": "weibo",
      "category": "tech",
      "riseSpeed": "1234%" // Only for Baidu
    }
  ],
  "trendAnalysis": {
    "totalTopics": 60,
    "averageHeat": 876543,
    "topRisingTopics": [],
    "platformHeatDistribution": {},
    "categoryHeatDistribution": {},
    "heatLevelDistribution": {
      "high": 10,
      "medium": 35,
      "low": 15
    },
    "updateTime": "2026-05-16T10:00:00.000Z"
  },
  "classification": {
    "tech": 15,
    "entertainment": 20,
    "sports": 10,
    "other": 15
  },
  "metadata": {
    "timestamp": "2026-05-16T10:00:00.000Z",
    "platforms": ["weibo", "toutiao", "baidu"],
    "limit": 20
  },
  "markdown": "# Hot Topic Tracker Report..." // Only if outputFormat=markdown
}
```

## Development

### Run tests
```bash
npm test
```

All tests cover:
- Topic classification accuracy
- Encoding compatibility (GBK/UTF-8)
- Empty data fallback mechanism
- Trend analysis calculation
- Platform fetch reliability

## Changelog

### v1.0.0
- **Feature**: Multi-platform hot topic crawling (Weibo, Toutiao, Baidu Index)
- **Feature**: Classification aggregation algorithm (8 category keyword matching)
- **Feature**: Heat trend analysis module (distribution, average, top rising)
- **Bugfix**: Empty data fallback - no crash on platform API failure
- **Bugfix**: Rate limit retry - automatic 3 retries with exponential backoff on 429/5xx errors
- **Bugfix**: Encoding compatibility - full support for GBK/GB2312/UTF-8 encoding for Chinese sites

## License

MIT
