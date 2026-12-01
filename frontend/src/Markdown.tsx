import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import highlight from 'rehype-highlight'
export default function Markdown({text}:{text:string}) {
 return <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[highlight]} skipHtml components={{
   img:({alt})=><span>{alt||'Image omitted'}</span>,
   a:({children})=><span className="link-text">{children}</span>,
 }}>{text}</ReactMarkdown></div>
}
