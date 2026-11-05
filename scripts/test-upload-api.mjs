async function testUpload() {
  const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
  const fileContent = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAA***REMOVED_WHATSAPP_TOKEN***+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  
  let header = '--' + boundary + '\r\n';
  header += 'Content-Disposition: form-data; name="file"; filename="healthcheck_dot.png"\r\n';
  header += 'Content-Type: image/png\r\n\r\n';
  
  const payload = Buffer.concat([
    Buffer.from(header, 'utf-8'),
    fileContent,
    Buffer.from('\r\n--' + boundary + '--\r\n', 'utf-8')
  ]);

  const res = await fetch('https://vigostore-admin.vercel.app/api/admin/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'multipart/form-data; boundary=' + boundary,
      'Cookie': 'admin_demo_session=true'
    },
    body: payload
  });

  console.log('Upload Status:', res.status);
  const data = await res.json();
  console.log('Upload Response:', data);
}

testUpload();
