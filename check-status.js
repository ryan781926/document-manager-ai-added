const http = require('http');

console.log('正在检查服务状态...\n');

// 检查前端 (3000端口)
checkPort(3000, '前端服务 (React)', (err, result) => {
  if (err) {
    console.log('❌ 前端服务 (3000端口): 无法访问');
    console.log('   错误:', err.message);
  } else {
    console.log('✅ 前端服务 (3000端口): 运行正常');
    console.log('   状态码:', result.statusCode);
    console.log('   访问地址: http://localhost:3000');
  }
  
  // 检查后端 (5000端口)
  checkPort(5000, '后端服务 (Express)', (err, result) => {
    if (err) {
      console.log('\n❌ 后端服务 (5000端口): 无法访问');
      console.log('   错误:', err.message);
    } else {
      console.log('\n✅ 后端服务 (5000端口): 运行正常');
      console.log('   状态码:', result.statusCode);
      console.log('   API地址: http://localhost:5000');
    }
    
    console.log('\n建议:');
    console.log('1. 确保在浏览器中访问: http://localhost:3000');
    console.log('2. 如果仍然无法访问，请检查:');
    console.log('   - 防火墙设置');
    console.log('   - 浏览器控制台是否有错误');
    console.log('   - 前端启动终端是否有错误信息');
  });
});

function checkPort(port, name, callback) {
  const options = {
    hostname: 'localhost',
    port: port,
    path: '/',
    method: 'GET',
    timeout: 3000
  };

  const req = http.request(options, (res) => {
    callback(null, { statusCode: res.statusCode });
    res.on('data', () => {});
    res.on('end', () => {});
  });

  req.on('error', (err) => {
    callback(err, null);
  });

  req.on('timeout', () => {
    req.destroy();
    callback(new Error('连接超时'), null);
  });

  req.end();
}

