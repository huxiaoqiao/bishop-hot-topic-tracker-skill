const axios = require('axios');
const axiosRetry = require('axios-retry').default;
const cheerio = require('cheerio');
const iconv = require('iconv-lite');
const _ = require('lodash');

// Configure axios with retry for rate limit handling (bug fix: frequency limit retry)
const httpClient = axios.create({
  timeout: 10000,
  responseType: 'arraybuffer', // Handle encoding manually
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  }
});

axiosRetry(httpClient, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    return axiosRetry.isNetworkOrIdempotentRequestError(error) ||
      error.response?.status === 429 ||
      error.response?.status >= 500;
  }
});

// Classification keyword mapping
const CLASSIFICATION_KEYWORDS = {
  tech: ['科技', '互联网', 'AI', '人工智能', '芯片', '算法', '程序员', '数码', '手机', '电脑', '软件', '硬件', '5G', '新能源', '汽车', '科技公司', '腾讯', '阿里', '字节', '华为', '苹果', '谷歌', '微软'],
  entertainment: ['娱乐', '明星', '电影', '流浪地球', '电视剧', '综艺', '歌手', '演员', '演唱会', '周杰伦', '音乐', '影视', '动漫', '游戏', '网红', '直播', '八卦', '上映', '定档'],
  sports: ['体育', '足球', '篮球', '奥运会', '世界杯', '运动员', '比赛', '赛事', 'NBA', 'CBA', '欧冠', '中超', '网球', '游泳', '跑步'],
  finance: ['财经', '股票', '基金', 'A股', '大盘', '上涨', '下跌', '经济', '金融', '投资', '理财', '银行', '房价', '楼市', '股市', '汇率', '通胀', 'GDP', '创业', '上市', '融资', '央行', '降准', '流动性'],
  social: ['社会', '民生', '疫情', '事故', '灾难', '政策', '法律', '交通', '教育', '医疗', '就业', '福利', '城市', '农村', '打工', '生活'],
  health: ['健康', '医疗', '疾病', '疫苗', '药品', '医院', '医生', '养生', '减肥', '健身', '营养'],
  politics: ['政策', '政府', '国家', '主席', '总理', '人大', '政协', '外交', '国际', '战争', '总统', '选举'],
  education: ['教育', '高考', '考研', '学校', '学生', '老师', '留学', '培训', '考试', '作业', '校园']
};

/**
 * Classify topic into category based on keywords
 * @param {string} title Topic title
 * @returns {string} Category name
 */
function classifyTopic(title) {
  if (!title) return 'other';
  
  for (const [category, keywords] of Object.entries(CLASSIFICATION_KEYWORDS)) {
    for (const keyword of keywords) {
      if (title.includes(keyword)) {
        return category;
      }
    }
  }
  return 'other';
}

/**
 * Decode response content with correct encoding (bug fix: encoding compatibility)
 * @param {Buffer} buffer Response buffer
 * @param {string} charset Detected charset
 * @returns {string} Decoded string
 */
function decodeContent(buffer, charset = 'utf-8') {
  try {
    if (charset.toLowerCase() === 'gbk' || charset.toLowerCase() === 'gb2312' || charset.toLowerCase() === 'gb18030') {
      return iconv.decode(buffer, 'gbk');
    }
    return buffer.toString('utf-8');
  } catch (e) {
    return buffer.toString('utf-8');
  }
}

/**
 * Get charset from response headers
 * @param {object} headers Axios response headers
 * @returns {string} Charset
 */
function getCharsetFromHeaders(headers) {
  const contentType = headers['content-type'] || '';
  const match = contentType.match(/charset=([^;]+)/i);
  return match ? match[1].trim() : 'utf-8';
}

/**
 * Fetch Weibo hot search top N
 * @param {number} limit Number of topics to return
 * @returns {Promise<Array>} List of topics
 */
async function fetchWeiboHot(limit = 20) {
  try {
    const response = await httpClient.get('https://s.weibo.com/top/summary?cate=realtimehot');
    const charset = getCharsetFromHeaders(response.headers);
    const html = decodeContent(response.data, charset);
    const $ = cheerio.load(html);
    
    const topics = [];
    $('#pl_top_realtimehot table tbody tr').each((index, element) => {
      if (index === 0) return; // Skip header row
      
      const rank = index;
      const title = $(element).find('.td-02 a').text().trim();
      const heatText = $(element).find('.td-02 span').text().trim();
      const heat = parseInt(heatText) || 0;
      const url = `https://s.weibo.com${$(element).find('.td-02 a').attr('href')}`;
      
      if (title) {
        topics.push({
          rank,
          title,
          heat,
          url,
          platform: 'weibo',
          category: classifyTopic(title)
        });
      }
    });
    
    return topics.slice(0, limit);
  } catch (e) {
    // Bug fix: empty data fallback
    console.warn(`Failed to fetch Weibo hot: ${e.message}, returning empty data`);
    return [];
  }
}

/**
 * Fetch Toutiao hot list top N
 * @param {number} limit Number of topics to return
 * @returns {Promise<Array>} List of topics
 */
async function fetchToutiaoHot(limit = 20) {
  try {
    const response = await httpClient.get('https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc');
    const charset = getCharsetFromHeaders(response.headers);
    const content = decodeContent(response.data, charset);
    const data = JSON.parse(content);
    
    const topics = data.data || [];
    return topics.slice(0, limit).map((item, index) => ({
      rank: index + 1,
      title: item.Title,
      heat: item.HotValue || 0,
      url: item.Url,
      platform: 'toutiao',
      category: classifyTopic(item.Title),
      image: item.Image.url
    }));
  } catch (e) {
    // Bug fix: empty data fallback
    console.warn(`Failed to fetch Toutiao hot: ${e.message}, returning empty data`);
    return [];
  }
}

/**
 * Fetch Baidu Index rising words top N
 * @param {number} limit Number of topics to return
 * @returns {Promise<Array>} List of topics
 */
async function fetchBaiduRising(limit = 20) {
  try {
    const response = await httpClient.get('https://top.baidu.com/board?tab=realtime');
    const charset = getCharsetFromHeaders(response.headers);
    const html = decodeContent(response.data, charset);
    const $ = cheerio.load(html);
    
    const topics = [];
    $('.category-wrap_iQLoo .content_1YWBm').each((index, element) => {
      const rank = index + 1;
      const title = $(element).find('.c-single-text-ellipsis').text().trim();
      const heatText = $(element).find('.hot-index_1Bl1a').text().trim();
      const heat = parseInt(heatText.replace(/[^\d]/g, '')) || 0;
      const url = $(element).find('a').attr('href');
      const riseSpeed = $(element).find('.rise_1s2zY').text().trim() || '';
      
      if (title) {
        topics.push({
          rank,
          title,
          heat,
          url,
          platform: 'baidu',
          category: classifyTopic(title),
          riseSpeed
        });
      }
    });
    
    return topics.slice(0, limit);
  } catch (e) {
    // Bug fix: empty data fallback
    console.warn(`Failed to fetch Baidu rising: ${e.message}, returning empty data`);
    return [];
  }
}

/**
 * Generate trend analysis report
 * @param {Array} allTopics All topics from all platforms
 * @returns {object} Trend analysis result
 */
function generateTrendAnalysis(allTopics) {
  if (allTopics.length === 0) {
    return {
      totalTopics: 0,
      averageHeat: 0,
      topRisingTopics: [],
      platformHeatDistribution: {},
      categoryHeatDistribution: {},
      heatLevelDistribution: {
        high: 0, // > 1M heat
        medium: 0, // 100k - 1M
        low: 0 // < 100k
      }
    };
  }
  
  const platformGroups = _.groupBy(allTopics, 'platform');
  const categoryGroups = _.groupBy(allTopics, 'category');
  
  const averageHeat = Math.round(_.meanBy(allTopics, 'heat'));
  
  const heatLevelDistribution = {
    high: allTopics.filter(t => t.heat > 1000000).length,
    medium: allTopics.filter(t => t.heat >= 100000 && t.heat <= 1000000).length,
    low: allTopics.filter(t => t.heat < 100000).length
  };
  
  const platformHeatDistribution = {};
  for (const [platform, topics] of Object.entries(platformGroups)) {
    platformHeatDistribution[platform] = {
      count: topics.length,
      averageHeat: Math.round(_.meanBy(topics, 'heat')),
      maxHeat: _.maxBy(topics, 'heat').heat
    };
  }
  
  const categoryHeatDistribution = {};
  for (const [category, topics] of Object.entries(categoryGroups)) {
    categoryHeatDistribution[category] = {
      count: topics.length,
      averageHeat: Math.round(_.meanBy(topics, 'heat')),
      topTopic: _.maxBy(topics, 'heat').title
    };
  }
  
  const topRisingTopics = _.orderBy(
    allTopics.filter(t => t.riseSpeed),
    [t => parseInt(t.riseSpeed.replace(/[^\d]/g, '')) || 0],
    ['desc']
  ).slice(0, 5);
  
  return {
    totalTopics: allTopics.length,
    averageHeat,
    topRisingTopics,
    platformHeatDistribution,
    categoryHeatDistribution,
    heatLevelDistribution,
    updateTime: new Date().toISOString()
  };
}

/**
 * Main skill entry function
 * @param {object} params Skill parameters
 * @returns {Promise<object>} Result
 */
async function run(params = {}) {
  const {
    platforms = ['weibo', 'toutiao', 'baidu'],
    limit = 20,
    enableClassification = true,
    enableTrendAnalysis = true,
    outputFormat = 'json'
  } = params;
  
  const fetchPromises = [];
  
  if (platforms.includes('weibo')) {
    fetchPromises.push(fetchWeiboHot(limit));
  }
  if (platforms.includes('toutiao')) {
    fetchPromises.push(fetchToutiaoHot(limit));
  }
  if (platforms.includes('baidu')) {
    fetchPromises.push(fetchBaiduRising(limit));
  }
  
  const results = await Promise.all(fetchPromises);
  let allTopics = _.flatten(results);
  
  // Remove classification if disabled
  if (!enableClassification) {
    allTopics = allTopics.map(t => _.omit(t, 'category'));
  }
  
  // Generate trend analysis if enabled
  let trendAnalysis = {};
  if (enableTrendAnalysis) {
    trendAnalysis = generateTrendAnalysis(allTopics);
  }
  
  // Generate classification stats if enabled
  let classification = {};
  if (enableClassification) {
    const categoryGroups = _.groupBy(allTopics, 'category');
    classification = Object.fromEntries(
      Object.entries(categoryGroups).map(([cat, topics]) => [cat, topics.length])
    );
  }
  
  const result = {
    topics: allTopics,
    trendAnalysis,
    classification,
    metadata: {
      timestamp: new Date().toISOString(),
      platforms,
      limit,
      enableClassification,
      enableTrendAnalysis
    }
  };
  
  if (outputFormat === 'markdown') {
    // Convert to markdown format
    let md = `# Hot Topic Tracker Report - ${new Date().toLocaleDateString('zh-CN')}\n\n`;
    md += `## Overview\n`;
    md += `- Total topics: ${result.trendAnalysis.totalTopics}\n`;
    md += `- Average heat: ${result.trendAnalysis.averageHeat}\n\n`;
    
    for (const platform of platforms) {
      const platformTopics = allTopics.filter(t => t.platform === platform);
      md += `## ${platform.charAt(0).toUpperCase() + platform.slice(1)} Top ${limit}\n\n`;
      md += `| Rank | Title | Heat | Category |\n|------|-------|------|----------|\n`;
      platformTopics.forEach(t => {
        md += `| ${t.rank} | [${t.title}](${t.url}) | ${t.heat} | ${t.category || '-'} |\n`;
      });
      md += `\n`;
    }
    
    if (enableTrendAnalysis) {
      md += `## Trend Analysis\n\n`;
      md += `### Heat Level Distribution\n`;
      md += `- High (>1M): ${trendAnalysis.heatLevelDistribution.high}\n`;
      md += `- Medium (100k-1M): ${trendAnalysis.heatLevelDistribution.medium}\n`;
      md += `- Low (<100k): ${trendAnalysis.heatLevelDistribution.low}\n\n`;
      
      md += `### Top Rising Topics\n`;
      trendAnalysis.topRisingTopics.forEach((t, i) => {
        md += `${i+1}. ${t.title} - Rise speed: ${t.riseSpeed}\n`;
      });
    }
    
    return {
      ...result,
      markdown: md
    };
  }
  
  return result;
}

// Run if executed directly
if (require.main === module) {
  run()
    .then(result => {
      console.log(JSON.stringify(result, null, 2));
      process.exit(0);
    })
    .catch(e => {
      console.error('Skill execution failed:', e);
      process.exit(1);
    });
}

module.exports = {
  run,
  fetchWeiboHot,
  fetchToutiaoHot,
  fetchBaiduRising,
  classifyTopic,
  decodeContent,
  generateTrendAnalysis
};
