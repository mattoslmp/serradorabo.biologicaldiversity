'use client';
import {Download} from './ReportAssets';
import {Localized,useLocale} from './Language';
import {useEffect,useState} from 'react';
import {fileURL,privateBlob} from '../lib/client';
import currentMethods from '../lib/methods.json';
import {MethodScope} from './MethodScope';
import RegionalOverlap from './RegionalOverlap';
import {IdentityMethods} from './IdentityReview';
import Evidence,{AnalysisEvidence,StaticFigureEvidence,FloristicEvidence} from './Evidence';
import TableDocumentation,{WcvpExplanation,PlateauExplanation,Reproduction} from './TableDocumentation';
import {SCI,WCVP,WCVP_GBIF,WCVP_PORTAL} from '../lib/tableDocumentation.mjs';

function LaboratoryMethods({edition}){
 const locale=useLocale();
 const protocol=edition?.laboratory_methods;
 const sections=protocol?.[locale];
 if(!Array.isArray(sections))return null;
 return <article lang={locale==='pt'?'pt-BR':'en'} translate="no" id="mm-lab">
  <h4>{locale==='pt'?'Métodos laboratoriais e bioinformáticos de ITS2':'ITS2 laboratory and bioinformatic methods'}</h4>
  {sections.map(section=><details key={section.title}><summary>{section.title}</summary>
   {section.paragraphs.map(paragraph=><p key={paragraph}>{paragraph}</p>)}</details>)}
  <p>{(protocol.references||[]).map((ref,i)=><span key={ref.url}>{i>0?' · ':''}<a href={ref.url} target="_blank" rel="noreferrer">{ref.label}</a></span>)}</p>
 </article>;
}
function RankAssignmentMethod(){
 const en=useLocale()==='en';
 return <p translate="no" lang={en?'en':'pt-BR'}>{en?
 'Each ASV retains its deepest named rank supported by sequence identity: species at ≥98%, genus at ≥95% and family at ≥90%. If a name is missing or falls short of the threshold, we use the next eligible ancestor. Above family, we retain the closest named PIMBA ancestor. A read is counted once per rank. Unresolved reads remain in the percentage denominator.':
 'Cada ASV recebe o nome no nível mais específico sustentado pela identidade: espécie ≥98%, gênero ≥95% e família ≥90%. Quando falta um nome ou a identidade fica abaixo do limiar, usamos o ancestral nomeado elegível mais próximo. Acima de família, preservamos a linhagem informada pelo PIMBA. Cada leitura é contada uma vez por nível e participa do denominador mesmo quando o nome fica sem resolução.'}</p>;
}
export function Methods({data}){
 const content=currentMethods,manifest=data.manifest||{},comparison=manifest.floristica;
 const principal=manifest.figures||[],extra=manifest.atlas_heatmaps||[],floristic=(comparison?.figuras||[]).filter(f=>!f.id?.includes('Figura16'));
 const [query,Query]=useState(''),[expanded,Expanded]=useState(false);
 const match=f=>!query||[f.id,f.title,f.caption].some(v=>String(v||'').toLowerCase().includes(query.toLowerCase()));
 const docs=manifest.tables||[];
 const inputs=[{label:'Planilha final Samples_Metadata',url:SCI+'inputs/final/Metadados_Finais.xlsx'},{label:'Metadados finais conciliados',url:SCI+'inputs/final/Metadados_ITS_Final.csv'},{label:'Entradas PIMBA (arquivo privado)',url:SCI+'inputs/r5/PIMBA.tar.xz'},{label:'Processamento R5: counts.csv, taxonomy.csv, metadata.csv, R e auditorias',url:SCI+'inputs/r5/PROCESSAMENTO_R5.tar.xz'},{label:'Inventário: Tabela 5 da Lume',url:SCI+'inputs/floristica/Lume_Tabela5.csv'},{label:'Planilha 650 de campo',url:SCI+'inputs/floristica/650_campo.xlsx'},{label:'Mapeamento WCVP v16 do projeto',url:SCI+'inputs/floristica/WCVP_v16.csv'}];
 const resources=docs.map(t=>t.name).filter(Boolean);
 return <MethodScope.Provider value={true}><Localized><section className="materials-methods">
 <h2>Materiais e métodos — protocolo científico completo</h2>
 <p>Esta seção reúne fontes de dados, unidades amostrais, parâmetros, procedimentos, scripts, comandos e produtos de cada figura e análise do Atlas. Os documentos metodológicos descrevem a edição R5 e os arquivos exibidos são aqueles da entrega ativa. As fichas abaixo documentam a base R5. Os métodos e scripts das pranchas atuais estão nas abas Figuras e Código e execução.</p>
 <nav className="methods-index" aria-label="Índice de materiais e métodos"><a href="#mm-inputs">1. Materiais e dados</a><a href="#mm-pipeline">2. Processamento científico</a><a href="#mm-wcvp">3. Inventário, WCVP e platôs</a><a href="#mm-figures">4. Métodos de todas as figuras</a><a href="#mm-interactive">5. Análises interativas e tabelas</a><a href="#mm-references">6. Referências e reprodução</a></nav>
 <section id="mm-inputs"><h3>1. Materiais, fontes e delineamento amostral</h3><p>O estudo começa na matriz de ASVs, sequências representativas FASTA e atribuições taxonômicas provenientes do PIMBA, não nos FASTQ originais. O cadastro final é conciliado por Sample_ID, e as bibliotecas de uma mesma unidade New_Field_ID são somadas. A análise florística combina a Tabela 5 do diagnóstico de março de 2025 com o ITS; os dados de coleta/censo datados sustentam a análise sazonal. Ocorrências bibliográficas são analisadas separadamente.</p><Evidence description="Materiais do estudo e produtos de intercâmbio" interpretation="A unidade de campo é a unidade analítica. Leituras, bibliotecas, ASVs, registros de espécimes e indivíduos são medidas diferentes." method="Conferência de identificadores, hashes e consistência da matriz; filtro vegetal; agregação por New_Field_ID; validação de replicação e coordenadas." inputs={inputs} processed={[{label:'Processamento R5 verificado',url:SCI+'inputs/r5/PROCESSAMENTO_R5.tar.xz'},{label:'Auditoria do metadado final',url:SCI+'inputs/final/Auditoria_Metadata_Final.csv'}]} outputs={[{label:'Manifesto científico ativo',path:'manifest.json'},{label:'Checksums da entrega',path:'SHA256SUMS.txt'},{label:'Metadados finais da entrega',path:'tables/Metadados_ITS_Final.csv'},{label:'Dados interativos',path:'atlas_data.json'}]} scripts={['publication/prepare_final_metadata.py','publication/floristica/verificar_pimba.py','publication/verify_atlas_review.py','R/01_metadata.R','R/02_import.R','publication/R/exportar_run.R'].map(p=>({label:p,url:SCI+p}))}/></section>
 <section id="mm-pipeline"><h3>2. Processamento e métodos analíticos</h3><LaboratoryMethods edition={data.review_edition}/><RankAssignmentMethod/><IdentityMethods data={data}/><p>As etapas abaixo registram as regras e parâmetros do código científico; resultados não estimáveis são preservados e filtros de navegador não recalculam testes inferenciais.</p><div className="method-grid">{(content.methods||[]).map((m,i)=><article className="method-card" key={m.title}><span className="eyebrow">{String(i+1).padStart(2,'0')}</span><h4>{m.title}</h4><p>{m.description}</p><h5>Scripts e parâmetros</h5><ul>{m.code.split(';').map(p=>p.trim()).filter(Boolean).map(p=><li key={p}><a href={SCI+p} target="_blank" rel="noreferrer">{p}</a></li>)}</ul></article>)}</div><Reproduction/></section>
 <section id="mm-wcvp"><h3>3. Inventário florístico, harmonização taxonômica e unidades de paisagem</h3>{comparison&&<RegionalOverlap comparison={comparison} methods/>}<WcvpExplanation comparison={comparison}/><PlateauExplanation metadata={data.metadata||[]}/><TableDocumentation name="concordancia_por_escala.csv" columns={Object.keys(comparison?.resumo?.[0]||{})}/><TableDocumentation name="taxons_filtrados.csv" columns={Object.keys(comparison?.taxons?.[0]||{})}/></section>
 <section id="mm-figures"><h3>4. Fichas metodológicas de todas as figuras disponíveis</h3><p>{principal.length} pranchas principais de ITS · {extra.length} heatmaps adicionais de família · {floristic.length} figuras florísticas/sazonais. Cada ficha documenta os dados e o procedimento da figura correspondente.</p><div className="controls"><label>Pesquisar figura<input aria-label="Pesquisar figura metodológica" value={query} onChange={e=>Query(e.target.value)} placeholder="Número, título, método…"/></label><button onClick={()=>Expanded(!expanded)}>{expanded?'Recolher fichas':'Expandir todas as fichas'}</button></div>{[{title:'Figuras principais de ITS',items:principal,fl:false},{title:'Heatmaps adicionais de família',items:extra,fl:false},{title:'Inventário e comparações florísticas',items:floristic,fl:true}].map(group=><section key={group.title}><h4>{group.title}</h4>{!group.items.length&&<p>Não disponibilizado no manifesto da entrega ativa.</p>}{group.items.filter(match).map(f=><details className="method-figure" key={f.id+String(expanded)} open={expanded?true:undefined}><summary><b>{f.id}</b> — {f.title}</summary>{group.fl?<><FloristicEvidence figure={f} comparison={comparison?.identity_policy?{...comparison,resumo:comparison.original_summary,taxons:[]}:comparison}/></>:<StaticFigureEvidence figure={f}/>}</details>)}</section>)}</section>
 <section id="mm-interactive"><h3>5. Gráficos interativos, tabelas e dicionário de dados</h3><p>Os gráficos são construídos com os dados da entrega; o comando geral reproduz a origem, e o navegador aplica os filtros. A tabela de interseções apresenta padrões exatos de detecção e não uma prova de endemismo.</p>{['map','taxonomy','heatmap','presence','alpha','rarefaction','beta','differential','phylogeny','intersections'].map(kind=><details className="method-figure" key={kind}><summary>{({map:'Mapa e metadados',taxonomy:'Composição taxonômica',heatmap:'Heatmaps',presence:'Presença e ausência',alpha:'Diversidade alfa',rarefaction:'Rarefação',beta:'Diversidade beta',differential:'Abundância diferencial',phylogeny:'Filogenia',intersections:'Interseções exatas'})[kind]}</summary><AnalysisEvidence kind={kind}/></details>)}<TableDocumentation name="intersecoes_exatas.csv" columns={['Grupos','Numero_grupos','N','Tipo_intersecao','Interpretacao','Grupos_sem_deteccao','Taxa']}/><TableDocumentation name="literatura_comparacao.csv" columns={['Rank','View','Group','Season','Taxon','Study_Reads','Study_Detected','Literature_Confirmed','Literature_Evidence']}/><details className="method-figure"><summary>Tabela de ASVs, taxonomia e identidade</summary><TableDocumentation name="taxonomia_ASV_identidade_revisada.csv" columns={['ASV','Identidade_pct','Nivel_mais_especifico','Taxon_mais_especifico','Grupo','Taxon_original','Taxon_revisado','Leituras','Percentual_do_grupo','Unidades_com_deteccao']}/><p>A identidade vem da terceira coluna da atribuição PIMBA multiplicada por 100. Cada ASV é ligada pelo identificador à matriz de contagens e à linhagem. O percentual da ASV usa todas as leituras atribuídas a plantas do grupo. O grupo Outros reúne um total inferior a 1% em cada barra. O agrupamento por área ou geofácies soma as leituras antes de calcular o percentual. Na comparação sazonal, cada unidade tem o mesmo peso.</p></details><h4>Acervo de tabelas da entrega</h4><p>{resources.length} arquivos listados no manifesto. Selecione um arquivo para consultar o dicionário das colunas e a proveniência.</p><CatalogDocs names={resources}/><details><summary>Arquivos científicos disponíveis</summary><ul className="evidence-links">{resources.map(n=><li key={n}>{fileURL('tables/'+n)?<a href={fileURL('tables/'+n)}>{n}</a>:n}</li>)}</ul></details></section>
 <section id="mm-references"><h3>6. Referências metodológicas e reprodução</h3><p><a href={WCVP} target="_blank" rel="noreferrer">WCVP v16 — repositório institucional Kew</a> · <a href={WCVP_GBIF} target="_blank" rel="noreferrer">Base no GBIF</a> · <a href={WCVP_PORTAL} target="_blank" rel="noreferrer">Sobre WCVP no portal Kew</a>.</p><ol className="references">{(content.references||[]).map(r=><li key={r.url}><b>{r.method}</b><p>{r.citation} <a href={r.url} target="_blank" rel="noreferrer">Fonte original ↗</a></p></li>)}</ol><h4>Estudos de Serra do Rabo e Bocaina — evidência contextual</h4>{data.local_literature?.search&&<p>{data.local_literature.search}</p>}<ol className="references">{(data.local_literature?.sources||[]).map(r=><li key={r.url}>{r.citation} <a href={r.url} target="_blank" rel="noreferrer">Artigo ↗</a></li>)}</ol><Reproduction/></section>
 </section></Localized></MethodScope.Provider>;
}

function CatalogDocs({names}){
 const [name,choose]=useState(''),[fields,setFields]=useState([]),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;
  setFields([]);setError('');
  const path='tables/'+name;
  const read=async()=>{const url=fileURL(path);if(!url)return privateBlob(path);const response=await fetch(url);if(!response.ok)throw Error('Arquivo indisponível.');return response.blob();};
  if(name)Promise.all([read(),import('papaparse')]).then(async([blob,parser])=>{
   const parsed=parser.default.parse(await blob.text(),{header:true,preview:1,skipEmptyLines:true});
   if(active)setFields(parsed.meta.fields||[]);
  }).catch(e=>{if(active)setError(e.message);});
  return ()=>{active=false;};
 },[name]);
 return <Localized><><label>Tabela científica <select aria-label="Tabela científica" value={name} onChange={e=>choose(e.target.value)}><option value="">Selecione uma tabela</option>{names.map(n=><option key={n} value={n}>{n}</option>)}</select></label>{error&&<p role="alert">{error}</p>}{name&&fields.length>0&&<TableDocumentation name={name} path={'tables/'+name} columns={fields}/>}</></Localized>;
}

export function CodeGuide({data}){
 const files=data.code_catalog||[];const [selected,Select]=useState('README.md'),[text,Text]=useState(''),[error,ErrorText]=useState('');
 useEffect(()=>{let alive=true;Text('');ErrorText('');privateBlob('code/'+selected).then(b=>b.text()).then(t=>{if(alive)Text(t)}).catch(e=>{if(alive)ErrorText(e.message)});return()=>{alive=false}},[selected]);
 return <Localized><><p>Programa completo da versão final, com o cadastro atualizado, entradas PIMBA, scripts de análise, figuras e aplicação React/Next.js. A execução cria um novo diretório de resultados e preserva as entregas anteriores.</p>
 <div className="controls"><a className="download-primary" href="https://github.com/mattoslmp/ITV-rel1-2026" target="_blank" rel="noreferrer">Código científico e pacote completo</a><a href="https://github.com/mattoslmp/ITV-rel1-2026/blob/main/README.md" target="_blank" rel="noreferrer">Reprodução e publicação no Ubuntu</a>{data.reportAccess?.manifest.figures[0].panels[0].script&&<Download access={data.reportAccess} path={data.reportAccess.manifest.figures[0].panels[0].script}>↓ R e Python · Figuras do relatório</Download>}</div>
 <div className="execution-steps"><article><b>1 · Extrair</b><p>Extraia o ZIP e abra um terminal na pasta scientific/.</p></article><article><b>2 · Conferir o ambiente</b><pre>python -m pip install -r publication/requirements.txt</pre><p>Use um ambiente virtual com Python 3.12.</p></article><article><b>3 · Executar</b><pre>bash scripts/reproduzir_sazonal.sh ../Serra_do_Rabo_sazonal</pre><p>O README também descreve a reanálise em R e a publicação autenticada com --publicar.</p></article></div>
 <label className="source-select">Código da base R5<select value={selected} onChange={e=>Select(e.target.value)}>{files.map(f=><option key={f.path} value={f.path}>{f.path}</option>)}</select></label>
 {error?<p role="alert">{error}</p>:<pre className="source-code"><code>{text||'Carregando código…'}</code></pre>}
 <p className="small muted">Arquivos exibidos pertencem à entrega autenticada. O ZIP contém todas as fontes e dependências declaradas; senhas e chaves administrativas não fazem parte do programa.</p></></Localized>;
}
