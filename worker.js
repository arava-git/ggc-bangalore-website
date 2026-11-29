export default { async fetch(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/submit') return env.ASSETS.fetch(request);
  const fail = (message, status) => new Response(message + '\nPlease go back and try again, or email godsglorychurchmedia@gmail.com directly.', {status, headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
  if (request.method !== 'POST') return fail('Method not allowed.',405);
  if (request.headers.get('Origin') !== url.origin) return fail('Invalid request origin.',403);
  if (!(request.headers.get('Content-Type') || '').startsWith('application/x-www-form-urlencoded')) return fail('Invalid form.',400);
  const reader=request.body?.getReader(); if(!reader) return fail('Missing form.',400);
  let size=0; const chunks=[]; while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();return fail('Submission too large.',413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const form=new URLSearchParams(new TextDecoder().decode(bytes));
  if(form.get('bot-field')) return fail('Invalid submission.',400);
  const kind=form.get('form-name');const prayer=kind==='prayer-request-popup';
  if(!prayer && kind!=='testimony-popup')return fail('Unknown form.',400);
  const message=(form.get(prayer?'Prayer Request':'Testimony')||'').trim();
  const name=(form.get('Name')||'').trim(), contact=(form.get('Contact')||'').trim();
  if(!message||message.length>10000||name.length>200||contact.length>300)return fail('Please check the length of your entries.',400);
  if(!env.RESEND_API_KEY)return fail('Email service is not configured yet.',503);
  const preference=prayer?'Keep Private':'Permission to contact about sharing';
  try {
    const result=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({from:'God’s Glory Church <notifications@ggcblr.org>',to:['godsglorychurchmedia@gmail.com'],subject:prayer?'GGC – New Prayer Request':'GGC – New Testimony',text:`Name: ${name||'Not provided'}\nContact: ${contact||'Not provided'}\n${preference}: ${form.get(preference)==='Yes'?'Yes':'No'}\n\n${message}`})});
    if(!result.ok)return fail('Email service could not accept your submission.',502);
    return Response.redirect(new URL('/thanks.html',url),303);
  }catch{return fail('Email service temporarily unavailable.',502);}
}};
