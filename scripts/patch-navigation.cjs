const fs=require('node:fs'),path=require('node:path');
const file=path.join(path.dirname(require.resolve('whatsapp-web.js/package.json')),'src/Client.js');let s=fs.readFileSync(file,'utf8');const marker='DAGIL_NAVIGATION_RECOVERY_V1';
if(!s.includes(marker)){
 const begin="        this.pupPage.on('framenavigated', async (frame) => {";
 const end="            await this.inject();\n        });\n    }";
 if(s.split(begin).length!==2||s.split(end).length!==2)throw Error('La biblioteca cambió: no se aplicó el parche de navegación');
 s=s.replace(begin,"        // "+marker+"\n        const handleNavigation = async (frame) => {");
 s=s.replace(end,"            await this.inject();\n        };\n        this.pupPage.on('framenavigated', (frame) => {\n            handleNavigation(frame).catch(error => this.emit('dagil_browser_error', error));\n        });\n    }");fs.writeFileSync(file,s);
}
console.log('Recuperación de errores de navegación instalada');
