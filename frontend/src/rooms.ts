import type {Page} from './types'

export const rooms = [
  {id:'atrium', name:'Atrium', title:'Local', accent:'intelligence.', description:'A private AI workspace. Walk through the building to meet your models, explore their capabilities and put them to work.'},
  {id:'vault', name:'Vault', title:'Private', accent:'by design.', description:'Your documents, conversations and prompts stay on this machine. Your local Ollama service runs the models.'},
  {id:'gallery', name:'Gallery', title:'The model', accent:'collection.', description:''},
  {id:'observatory', name:'Observatory', title:'Measured', accent:'intelligence.', description:''},
  {id:'studio', name:'Studio', title:'Take a seat', accent:'in the studio.', description:'Start a private conversation, compare two models or run an experiment on your hardware.'},
] as const

export const roomImage=(id:string)=>'/rooms/'+id+'.webp'

const pageRooms:Record<Page,number> = {
  Overview:0, 'AI Playground':4, 'Document Intelligence':1, Settings:1,
  'Model Arena':2, 'Quantization Studio':2, 'Benchmark Lab':3, 'Temperature Lab':3,
  'Reliability Center':3, Reports:3,
}
export const roomForPage=(page:Page)=>rooms[pageRooms[page]]
