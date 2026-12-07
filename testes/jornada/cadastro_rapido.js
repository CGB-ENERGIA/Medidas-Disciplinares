(async()=>{const $=id=>document.getElementById(id),r=[];const S=__t.S;S.emps.length=0;
 location.hash='#cadastro';await new Promise(z=>setTimeout(z,50));
 const add=async(tipo,base,n,nomes,reg)=>{$('rTipo').value=tipo;$('rTipo').dispatchEvent(new Event('change'));if(n)$('rN').value=n;$('rBase').value=base;$('rNomes').value=nomes||'';if(reg)$('rReg').value=reg;$('fRap').requestSubmit();await new Promise(z=>setTimeout(z,30));return $('rMsg').textContent};
 r.push(await add('p16','SPOT Santa Inês'));r.push($('rInfo').textContent);
 r.push(await add('p8','SPOT Barra do Corda',0,'','EQ'));
 r.push(await add('com','Bacabal',0,'João Pereira'));
 r.push(await add('emg','Pedreiras',2,'10234 Maria Souza F\nCarlos Lima'));
 r.push(await add('p16','SPOT Santa Inês',4));r.push($('rInfo').textContent);
 r.push(S.emps.map(e=>[e.mat,e.nome,e.sexo,e.equipe,e.ciclo,e.off,e.regime,e.h1+'-'+e.h4].join('|')).join('\n'));
 r.push('linhas tabela '+document.querySelectorAll('#empTab tbody tr').length);
 document.querySelector('#empTab tbody tr').click();r.push('detalhe aberto '+$('dEmp').open+' '+$('eNome').value);
 return r.join('\n')})()
