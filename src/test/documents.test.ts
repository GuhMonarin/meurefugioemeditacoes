import {describe,it,expect} from 'vitest';
import {appendSuggestion,documentInput,buildAssistancePrompt} from '@/lib/documents';
describe('Escrita pessoal e ajuda opcional',()=>{
 it('preserva as palavras da pessoa ao adicionar uma sugestão',()=>{expect(appendSuggestion('Minha reflexão pessoal.','Sugestão opcional.')).toBe('Minha reflexão pessoal.\n\nSugestão opcional.');});
 it('não aceita um texto sem título',()=>{expect(documentInput.safeParse({kind:'sermon',title:'  ',reference:'João 3:16',content:'Texto',favorite:false}).success).toBe(false);});
 it('solicita sugestões de sermão sem assumir uma denominação',()=>{const prompt=buildAssistancePrompt({kind:'sermon',reference:'João 3:16',content:'Minhas palavras',request:'Ajude a organizar'});expect(prompt).toContain('Não assuma uma denominação');expect(prompt).toContain('Minhas palavras');expect(prompt).toContain('três pontos');});
});
