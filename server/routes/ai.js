const express = require('express');
const router = express.Router();
const http = require('http');
const db = require('../config/db');
require('dotenv').config();

/**
 * 修复中文文件名编码问题
 */
function fixFilenameEncoding(filename) {
  if (!filename) return filename;
  
  try {
    // 先尝试直接使用，如果已经是正确的 UTF-8，不会出错
    Buffer.from(filename, 'utf8');
    // 如果文件名看起来像是 Latin1 误读的 UTF-8，进行转换
    if (/[^\x00-\x7F]/.test(filename) && /[\x80-\xFF]/.test(filename)) {
      // 尝试从 Latin1 转换回 UTF-8
      const fixed = Buffer.from(filename, 'latin1').toString('utf8');
      // 检查转换后的结果是否包含中文字符
      if (/[\u4e00-\u9fa5]/.test(fixed)) {
        return fixed;
      }
    }
  } catch (e) {
    // 如果出错，尝试从 Latin1 转换
    try {
      const fixed = Buffer.from(filename, 'latin1').toString('utf8');
      if (/[\u4e00-\u9fa5]/.test(fixed)) {
        return fixed;
      }
    } catch (e2) {
      // 转换失败，保持原样
    }
  }
  
  return filename;
}

/**
 * 从数据库中检索相关文件内容
 * 基于查询关键词搜索文档内容
 */
async function searchRelevantContent(query, limit = 5) {
  try {
    // 将查询拆分为关键词（支持中文和英文）
    const keywords = query.trim().split(/[\s，。、；：！？,.;:!?]+/).filter(k => k.length > 0);
    
    if (keywords.length === 0) {
      return [];
    }
    
    let sql = `SELECT id, original_filename, profession, description, file_content 
               FROM files 
               WHERE file_content IS NOT NULL 
                 AND file_content != '' 
                 AND file_content != 'NULL'
                 AND LENGTH(file_content) > 10`;
    
    const params = [];
    
    // 构建搜索条件：使用 OR 连接多个关键词
    if (keywords.length > 0) {
      const conditions = [];
      keywords.forEach(keyword => {
        if (keyword.length > 0) {
          conditions.push(`(file_content LIKE ? OR original_filename LIKE ? OR description LIKE ?)`);
          const pattern = `%${keyword}%`;
          params.push(pattern, pattern, pattern);
        }
      });
      
      if (conditions.length > 0) {
        sql += ` AND (${conditions.join(' OR ')})`;
      }
    }
    
    // 按相关性排序：文件名匹配 > 描述匹配 > 内容匹配
    sql += ` ORDER BY 
               CASE 
                 WHEN original_filename LIKE ? THEN 1
                 WHEN description LIKE ? THEN 2
                 ELSE 3
               END,
               upload_time DESC 
             LIMIT ?`;
    
    // 添加排序参数（使用第一个关键词或整个查询）
    const sortPattern = keywords.length > 0 ? `%${keywords[0]}%` : `%${query}%`;
    params.push(sortPattern, sortPattern, limit);
    
    let [files] = await db.query(sql, params);
    
    // 修复中文文件名编码问题
    files = files.map(file => {
      if (file.original_filename) {
        file.original_filename = fixFilenameEncoding(file.original_filename);
      }
      return file;
    });
    
    // 如果精确匹配没有结果，尝试更宽松的匹配
    if (files.length === 0 && keywords.length > 0) {
      console.log('精确匹配无结果，尝试更宽松的匹配...');
      let [looseFiles] = await db.query(
        `SELECT id, original_filename, profession, description, file_content 
         FROM files 
         WHERE file_content IS NOT NULL 
           AND file_content != '' 
           AND file_content != 'NULL'
           AND LENGTH(file_content) > 10
         ORDER BY upload_time DESC 
         LIMIT ?`,
        [limit]
      );
      
      // 修复中文文件名编码问题
      looseFiles = looseFiles.map(file => {
        if (file.original_filename) {
          file.original_filename = fixFilenameEncoding(file.original_filename);
        }
        return file;
      });
      
      if (looseFiles.length > 0) {
        console.log(`找到 ${looseFiles.length} 个有内容的文件，将用于AI分析`);
        return processFileContexts(looseFiles, query);
      }
    }
    
    return processFileContexts(files, query);
  } catch (error) {
    console.error('搜索相关内容失败:', error);
    return [];
  }
}

/**
 * 从AI回答中提取实际使用的文档编号
 * 支持多种格式：
 * - "使用的文档：文档1、文档2"
 * - "使用的文档: 文档1, 文档2"
 * - "使用的文档：文档1"
 * - 或者从回答中查找"根据【文档X】"的格式
 */
function extractUsedDocNumbers(answer) {
  const usedNumbers = new Set();
  
  // 方法1：查找"使用的文档："行
  const usedDocsMatch = answer.match(/使用的文档[：:]\s*文档[\d、，, ]+/i);
  if (usedDocsMatch) {
    const docNumbers = usedDocsMatch[0].match(/文档(\d+)/g);
    if (docNumbers) {
      docNumbers.forEach(doc => {
        const num = parseInt(doc.replace('文档', ''));
        if (num > 0) {
          usedNumbers.add(num);
        }
      });
    }
  }
  
  // 方法2：如果方法1没找到，从回答中查找"根据【文档X】"或"根据文档X"的格式
  if (usedNumbers.size === 0) {
    const docRefPatterns = [
      /【文档(\d+)】/g,
      /文档(\d+)/g
    ];
    
    docRefPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(answer)) !== null) {
        const num = parseInt(match[1] || match[0].replace('文档', ''));
        if (num > 0) {
          usedNumbers.add(num);
        }
      }
    });
  }
  
  // 如果还是没找到，返回空数组（表示无法确定，将返回所有文档）
  if (usedNumbers.size === 0) {
    console.log('警告：无法从AI回答中提取使用的文档编号，将返回所有搜索到的文档');
    return []; // 返回空数组表示返回所有文档
  }
  
  return Array.from(usedNumbers).sort((a, b) => a - b);
}

/**
 * 处理文件内容，提取相关片段
 */
function processFileContexts(files, query) {
  const contexts = [];
  
  files.forEach(file => {
    const content = file.file_content || '';
    const keywords = query.trim().split(/[\s，。、；：！？,.;:!?]+/).filter(k => k.length > 0);
    
    // 确保文件名已修复编码
    const filename = fixFilenameEncoding(file.original_filename || file.filename || '');
    
    // 如果内容中包含查询关键词，提取相关片段
    let snippet = '';
    if (keywords.length > 0) {
      // 查找第一个关键词的位置
      let foundIndex = -1;
      for (const keyword of keywords) {
        const index = content.toLowerCase().indexOf(keyword.toLowerCase());
        if (index !== -1) {
          foundIndex = index;
          break;
        }
      }
      
      if (foundIndex !== -1) {
        // 提取关键词周围的内容（前后各300字符）
        const start = Math.max(0, foundIndex - 300);
        const end = Math.min(content.length, foundIndex + 300);
        snippet = content.substring(start, end);
      } else {
        // 如果没有找到关键词，提取前800字符
        snippet = content.substring(0, 800);
      }
    } else {
      // 如果没有关键词，提取前800字符
      snippet = content.substring(0, 800);
    }
    
    if (snippet.trim()) {
      contexts.push({
        filename: filename,
        profession: file.profession,
        description: file.description || '',
        content: snippet.trim()
      });
    }
  });
  
  return contexts;
}

/**
 * 使用Ollama原生API调用
 */
async function callOllamaAPI(model, messages, options = {}) {
  return new Promise((resolve, reject) => {
    const baseURL = process.env.AI_API_BASE_URL || 'http://localhost:11434';
    let ollamaURL = baseURL.replace('/v1', '').trim();
    if (!ollamaURL.startsWith('http://') && !ollamaURL.startsWith('https://')) {
      ollamaURL = 'http://' + ollamaURL;
    }

    const url = new URL(ollamaURL);
    const apiPath = '/api/chat';

    const requestData = {
      model: model,
      messages: messages,
      stream: false,
      options: {
        temperature: options.temperature || 0.1,
        num_predict: options.max_tokens || 1500
      }
    };

    const postData = JSON.stringify(requestData);

    console.log(`Ollama请求: ${url.protocol}//${url.hostname}:${url.port || 11434}${apiPath}`);
    console.log(`模型: ${model}`);

    const req = http.request({
      hostname: url.hostname,
      port: url.port || 11434,
      path: apiPath,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: options.timeout || 180000 // 180秒超时
    }, (res) => {
      let data = '';

      if (res.statusCode !== 200) {
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          reject(new Error(`Ollama请求失败，状态码: ${res.statusCode}, 响应: ${data}`));
        });
        return;
      }

      res.on('data', (chunk) => { 
        data += chunk.toString('utf8');
      });
      
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          if (response.message && response.message.content) {
            resolve({
              choices: [{ message: { content: response.message.content } }]
            });
          } else {
            reject(new Error('Ollama响应格式错误: ' + JSON.stringify(response)));
          }
        } catch (error) {
          reject(new Error('解析Ollama响应失败: ' + error.message + ', 原始响应: ' + data.substring(0, 200)));
        }
      });
    });

    req.on('error', (error) => {
      reject(new Error('Ollama请求失败: ' + error.message));
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Ollama请求超时'));
    });

    req.write(postData);
    req.end();
  });
}

/**
 * AI问答接口
 * POST /api/ai/ask
 */
router.post('/ask', async (req, res) => {
  try {
    const { question } = req.body;
    
    if (!question || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: '请输入问题'
      });
    }

    const userQuestion = question.trim();
    console.log(`问题: ${userQuestion}`);

    // 1. 搜索相关文档内容
    const relevantDocs = await searchRelevantContent(userQuestion, 3);
    console.log(`找到 ${relevantDocs.length} 个相关文档`);

    if (relevantDocs.length === 0) {
      return res.json({
        success: true,
        answer: '在现有文档中未找到相关信息。请确保已上传相关文档，并且文档内容已正确提取。',
        sources: []
      });
    }

    // 2. 构建提示词 - 严格要求只基于文档内容回答
    let contextText = '';
    // 记录文档编号映射（用于调试）
    const docMapping = [];
    relevantDocs.forEach((doc, index) => {
      const docNumber = index + 1;
      docMapping.push({
        number: docNumber,
        filename: doc.filename,
        profession: doc.profession
      });
      contextText += `\n【文档${docNumber}：${doc.filename}】${doc.profession}\n`;
      if (doc.description) {
        contextText += `描述：${doc.description}\n`;
      }
      contextText += `内容片段：${doc.content}\n`;
    });
    
    // 输出文档编号映射（用于调试）
    console.log('文档编号映射：');
    docMapping.forEach(mapping => {
      console.log(`  文档${mapping.number}: ${mapping.filename} (${mapping.profession})`);
    });

    const systemPrompt = `你是一个专业的文档问答助手。你的任务是**严格基于**提供的文档内容回答用户的问题。

**重要规则：**
1. **只能**使用提供的文档内容来回答问题
2. **禁止**使用你自身的知识或生成文档中不存在的信息
3. 如果文档中没有相关信息，必须明确说明"在提供的文档中未找到相关信息"
4. 不要猜测、推断或补充文档中没有的内容
5. 如果文档内容不足以回答问题，直接说明文档中没有相关信息
6. **在回答中标注引用来源**：当引用文档内容时，请使用"根据【文档X】"或"根据文档X的内容"的格式标注引用来源
7. **在回答末尾必须明确列出使用的文档编号**：在回答的最后，必须单独一行列出"使用的文档：文档X、文档Y"（只列出实际引用了内容的文档，未使用的文档不要列出）

请仔细阅读文档内容，然后回答用户的问题，并在回答中标注引用来源，最后列出使用的文档编号。`;

    const userPrompt = `基于以下文档内容回答问题：

${contextText}

问题：${userQuestion}

请严格按照文档内容回答，不要添加文档中没有的信息。在回答时，请标注引用的文档来源（如：根据【文档1】的内容...）。在回答的最后，必须单独一行列出"使用的文档：文档X、文档Y"（只列出实际引用了内容的文档）。`;

    // 3. 调用Ollama API
    const model = process.env.AI_MODEL || 'qwen2.5:7b';
    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ];

    console.log(`正在调用AI模型: ${model}`);
    console.log(`使用方式: Ollama原生API`);
    console.log(`API地址: ${process.env.AI_API_BASE_URL || 'http://localhost:11434'}`);
    console.log(`提示词长度: ${userPrompt.length} 字符`);

    const startTime = Date.now();
    
    try {
      const response = await callOllamaAPI(model, messages, {
        temperature: 0.1,
        max_tokens: 1500,
        timeout: 180000
      });

      const endTime = Date.now();
      let answer = response.choices[0].message.content.trim();
      
      console.log(`AI响应成功，耗时: ${endTime - startTime}ms`);
      console.log(`AI回答长度: ${answer.length} 字符`);
      console.log(`AI回答预览: ${answer.substring(0, 100)}...`);

      // 4. 解析AI回答，提取实际使用的文档编号
      const usedDocNumbers = extractUsedDocNumbers(answer);
      console.log(`AI实际使用的文档编号: ${usedDocNumbers.join(', ')}`);
      
      // 5. 只返回AI实际使用的文档
      let usedSources;
      if (usedDocNumbers.length > 0) {
        // 如果找到了使用的文档编号，只返回这些文档
        usedSources = relevantDocs
          .map((doc, index) => ({
            docNumber: index + 1,
            filename: doc.filename,
            profession: doc.profession,
            description: doc.description,
            content: doc.content
          }))
          .filter((source) => usedDocNumbers.includes(source.docNumber));
        console.log(`返回 ${usedSources.length} 个实际使用的文档`);
      } else {
        // 如果无法确定使用的文档，返回所有文档（向后兼容）
        usedSources = relevantDocs.map((doc, index) => ({
          docNumber: index + 1,
          filename: doc.filename,
          profession: doc.profession,
          description: doc.description,
          content: doc.content
        }));
        console.log(`无法确定使用的文档，返回所有 ${usedSources.length} 个文档`);
      }
      
      // 从回答中移除"使用的文档"这一行（如果存在）
      answer = answer.replace(/\n使用的文档[：:]\s*文档[\d、，, ]+\s*$/i, '').trim();
      
      // 6. 返回结果（只包含AI实际使用的文档）
      res.json({
        success: true,
        answer: answer,
        sources: usedSources,
        docMapping: docMapping // 添加文档编号映射（用于前端调试）
      });
    } catch (error) {
      console.error('AI调用失败:', error);
      res.status(500).json({
        success: false,
        message: `AI服务错误: ${error.message}`
      });
    }
  } catch (error) {
    console.error('AI问答错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器错误'
    });
  }
});

/**
 * 检查AI配置
 * GET /api/ai/config
 */
router.get('/config', async (req, res) => {
  try {
    const baseURL = process.env.AI_API_BASE_URL || 'http://localhost:11434';
    const model = process.env.AI_MODEL || 'qwen2.5:7b';
    
    res.json({
      success: true,
      configured: true,
      model: model,
      apiBaseURL: baseURL,
      type: 'Ollama'
    });
  } catch (error) {
    res.json({
      success: false,
      configured: false,
      message: error.message
    });
  }
});

module.exports = router;

