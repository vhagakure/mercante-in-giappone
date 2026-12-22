(() => {
  'use strict';
  // A single A5 page is rendered on the customer's device. Names and order
  // codes never leave the site for an external document or font service.
  function pdf(jpeg,w,h,description) {
    const parts=[],offsets=[0],utf8=new TextEncoder();
    let size=0;
    function put(value) {
      const part=typeof value==='string'?utf8.encode(value):value;
      parts.push(part);size+=part.byteLength;
    }
    function object(id,text) {
      offsets[id]=size;
      put(id+' 0 obj\n'+text);
    }
    put('%PDF-1.5\n%âãÏÓ\n');
    object(1,'<< /Type /Catalog /Pages 2 0 R /Lang (it-IT) >>\nendobj\n');
    object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
    object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] /Resources << /XObject << /Ticket 4 0 R >> >> /Contents 5 0 R >>\nendobj\n');
    object(4,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.byteLength+' >>\nstream\n');
    put(jpeg); put('\nendstream\nendobj\n');
    const alt=description.split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
    const content='/Span << /ActualText <feff'+alt+'> >> BDC\nq\n420 0 0 595 0 0 cm\n/Ticket Do\nQ\nEMC\n';
    object(5,'<< /Length '+content.length+' >>\nstream\n'+content+'endstream\nendobj\n');
    const start=size;
    put('xref\n0 6\n0000000000 65535 f \n');
    for (const offset of offsets.slice(1)) put(String(offset).padStart(10,'0')+' 00000 n \n');
    put('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
    return new Blob(parts,{type:'application/pdf'});
  }
  async function makeReceipt(order) {
    if (order.status!=='paid' || !order.name || !order.code || !order.paidAt) throw new Error('incomplete');
    const logo=new Image();
    logo.src='media/brand/logo-bianco.svg';
    await Promise.allSettled([logo.decode(),document.fonts.load('700 16px Inter'),document.fonts.load('16px Inter'),document.fonts.load('32px Bodoni')]);
    const canvas=document.createElement('canvas');
    const factor=4;
    canvas.width=420*factor;canvas.height=595*factor;
    const c=canvas.getContext('2d',{alpha:false});
    c.scale(factor,factor);
    const ink='#191715',ivory='#fffaf1',red='#aa311f',gray='#62574e';
    const date=ts=>new Date(ts*1000).toLocaleString('it-IT',{timeZone:'Europe/Rome',day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'});
    const total=(order.amount/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
    const status=order.testing?'PROVA · NON VALIDA PER IL RITIRO':order.collectedAt?'RITIRATO IL '+date(order.collectedAt):'RITIRO DAL '+order.from.toUpperCase();
    const lines=[];
    function text(value,x,y,size,weight=400,color=ink,width=358,family='Inter, Arial, sans-serif') {
      c.fillStyle=color;
      c.font=weight+' '+size+'px '+family;
      c.fillText(value,x,y,width);
      lines.push(value);
    }
    function rule(y) { c.fillStyle='#cec4b7';c.fillRect(30,y,360,.65); }
    c.fillStyle=ivory;c.fillRect(0,0,420,595);
    c.fillStyle=ink;c.fillRect(0,0,420,102);
    if (logo.naturalWidth) c.drawImage(logo,29,25,78,52);
    else text('HAGAKURE',26,55,12,700,ivory,81);
    text('Mercante in Giappone',124,50,24,400,ivory,267,'Bodoni, Georgia, serif');
    text('RICEVUTA DI ACQUISTO',125,74,10,700,'#f98b73');
    text('CODICE DI ACQUISTO',30,137,10,700,gray);
    text(order.code,29,175,31,700,red);
    rule(195);
    text('NOME E COGNOME',30,220,10,700,gray);
    c.font='700 18px Inter, Arial, sans-serif';
    const name=order.name;
    if (c.measureText(name).width<=360) text(name,30,248,18,700);
    else {
      const chars=[...name];
      const half=Math.floor(chars.length/2);
      let cut=chars.indexOf(' ',Math.round(half*.75));
      if(cut<0||cut>half*1.25)cut=half;
      text(chars.slice(0,cut).join('').trim(),30,240,15,700);
      text(chars.slice(cut).join('').trim(),30,258,15,700);
    }
    text('PAGAMENTO',30,289,10,700,gray);
    text(date(order.paidAt),30,310,13,400,ink,205);
    text('TOTALE',265,289,10,700,gray);
    text(total,265,310,15,700,ink,125);
    text('QUANTITÀ',30,343,10,700,gray);
    text(order.quantity+(order.quantity===1?' cofanetto':' cofanetti'),30,364,14,700);
    rule(385);
    text('SEDE DI RITIRO',30,413,10,700,gray);
    const [restaurant,street]=order.venue.split(' | ');
    text(restaurant,30,439,18,700);
    text(street||'',30,461,14);
    c.fillStyle=red;c.fillRect(30,483,360,40);
    text(status,43,508,13,700,'#ffffff',334);
    text(order.testing?'Pagamento simulato.':order.collectedAt?'Ordine già consegnato.':'Presenta questa ricevuta sul telefono o stampata.',30,551,12,700);
    text('Hagakure · Mercante in Giappone',30,572,11,400,gray);
    const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.965));
    if (image?.type!=='image/jpeg') throw new Error('image');
    return pdf(new Uint8Array(await image.arrayBuffer()),canvas.width,canvas.height,lines.join('\n'));
  }
  window.downloadReceipt=async order=>{
    const file=await makeReceipt(order);
    const url=URL.createObjectURL(file),link=document.createElement('a');
    link.download='Mercante-'+order.code+'.pdf';link.href=url;
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),120000);
  };
})();
