const fs = require('fs');
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const path = require('path');

/**
 * 从文件中提取文本内容
 * @param {string} filePath - 文件路径
 * @returns {Promise<string>} - 提取的文本内容
 */
async function extractTextFromFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  
  try {
    switch (ext) {
      case '.pdf':
        return await extractTextFromPDF(filePath);
      
      case '.docx':
        return await extractTextFromDOCX(filePath);
      
      case '.doc':
        // DOC格式需要特殊处理，这里暂时返回空
        console.log('DOC格式暂不支持文本提取');
        return '';
      
      case '.txt':
        return await extractTextFromTXT(filePath);
      
      default:
        // 其他格式暂不支持
        return '';
    }
  } catch (error) {
    console.error(`提取文件内容失败 ${filePath}:`, error.message);
    return '';
  }
}

/**
 * 从PDF文件提取文本
 */
async function extractTextFromPDF(filePath) {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdf(dataBuffer);
    return data.text || '';
  } catch (error) {
    console.error('PDF提取失败:', error.message);
    return '';
  }
}

/**
 * 从DOCX文件提取文本
 */
async function extractTextFromDOCX(filePath) {
  try {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value || '';
  } catch (error) {
    console.error('DOCX提取失败:', error.message);
    return '';
  }
}

/**
 * 从TXT文件提取文本
 */
async function extractTextFromTXT(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    console.error('TXT读取失败:', error.message);
    return '';
  }
}

module.exports = {
  extractTextFromFile
};

