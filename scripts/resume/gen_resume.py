# -*- coding: utf-8 -*-
r"""脱敏简历 PDF 生成器（reportlab，单页 A4）。
相对原件改动：删除手机号；作品链接由 /portfolio/ 改为 /works/；姓名与元数据 Title/Author 统一为 ChenJson。
字体：SimSun 正文、SimHei 标题（来自 C:\Windows\Fonts，本机生成）。
用法：python gen_resume.py <输出路径>
"""
import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, Frame, PageTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable,
)
from reportlab.lib.styles import ParagraphStyle

# 字体来自本机 Windows 字体目录；在非 Windows 机器生成前需把两个路径改为可用的中文字体
FONT_SUN = r'C:\Windows\Fonts\simsun.ttc'
FONT_HEI = r'C:\Windows\Fonts\simhei.ttf'
if not (os.path.exists(FONT_SUN) and os.path.exists(FONT_HEI)):
    raise SystemExit('缺少中文字体（SimSun/SimHei），请修改本脚本顶部字体路径后再生成')
pdfmetrics.registerFont(TTFont('SimSun', FONT_SUN, subfontIndex=0))
pdfmetrics.registerFont(TTFont('SimHei', FONT_HEI))

INK = HexColor('#1f2937')
GRAY = HexColor('#6b7280')
BLUE = HexColor('#0a58ca')
LINE = HexColor('#d0d7de')

styles = {
    'name': ParagraphStyle('name', fontName='SimHei', fontSize=18, leading=21, textColor=INK, spaceAfter=2),
    'title': ParagraphStyle('title', fontName='SimHei', fontSize=11.5, leading=14, textColor=BLUE, spaceAfter=3),
    'contact': ParagraphStyle('contact', fontName='SimSun', fontSize=8.8, leading=12, textColor=GRAY),
    'direction': ParagraphStyle('direction', fontName='SimSun', fontSize=8.8, leading=12, textColor=INK, spaceBefore=3),
    'section': ParagraphStyle('section', fontName='SimHei', fontSize=11, leading=13.5, textColor=BLUE, spaceBefore=5, spaceAfter=2),
    'bullet': ParagraphStyle('bullet', fontName='SimSun', fontSize=8.7, leading=11.9, textColor=INK, leftIndent=11, firstLineIndent=-11, spaceAfter=1),
    'skill_b': ParagraphStyle('skill_b', fontName='SimSun', fontSize=8.7, leading=11.8, textColor=INK, spaceAfter=0.5),
    'entry_h': ParagraphStyle('entry_h', fontName='SimHei', fontSize=9.3, leading=12.5, textColor=INK),
    'date': ParagraphStyle('date', fontName='SimSun', fontSize=8.7, leading=12.5, textColor=GRAY, alignment=2),
    'sub': ParagraphStyle('sub', fontName='SimSun', fontSize=8.4, leading=12, textColor=GRAY, spaceAfter=1),
    'linkline': ParagraphStyle('linkline', fontName='SimSun', fontSize=8.7, leading=12.4, textColor=INK, spaceAfter=2),
}

def section(title):
    return [
        Paragraph(title, styles['section']),
        HRFlowable(width='100%', thickness=0.7, color=LINE, spaceBefore=0, spaceAfter=3),
    ]

def bullets(items):
    return [Paragraph('◆ ' + t, styles['bullet']) for t in items]

def header_row(left, date_text):
    t = Table(
        [[Paragraph(left, styles['entry_h']), Paragraph(date_text, styles['date'])]],
        colWidths=[340, 167],
    )
    t.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'BOTTOM'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 1),
    ]))
    return t

WORKS_URL = 'https://chenjson59-jpg.github.io/works/'

story = []
story.append(Paragraph('ChenJson', styles['name']))
story.append(Paragraph('AI应用开发工程师', styles['title']))
story.append(Paragraph('邮箱：chenjson02507@163.com&nbsp;&nbsp;|&nbsp;&nbsp;本科&nbsp;&nbsp;|&nbsp;&nbsp;广东深圳', styles['contact']))
story.append(Paragraph('方向：Python 后端、RAG 应用、LLM 工作流、智能体应用、AIGC 系统开发与工程化落地', styles['direction']))

story += section('个人概况')
story += bullets([
    '计算机科学与技术本科，具备 Python 后端、NLP 和大模型应用开发基础，能围绕业务场景完成需求拆解、原型开发、接口封装和问题闭环。',
    '系统实践文档解析、结构化抽取、Embedding、Chroma 向量检索、Prompt 约束、JSON 容错、多角色 LLM 工作流和生成结果规则校验。',
    '重视 RAG 引用有效性、无检索降级、缺失信息占位、离线评测和回归验证，能够使用 FastAPI、Celery、Redis 将长耗时模型任务工程化。',
])

story += section('核心技能')
skills = [
    ('Python 与后端', 'Python、FastAPI、Pydantic、RESTful API、Celery、Redis、ThreadPoolExecutor、异步任务、状态轮询和日志排查'),
    ('RAG 与向量检索', '文档清洗、章节感知分块、Embedding、Chroma、top-k 检索、检索降级、空结果处理、引用越界检查和文档匹配校验'),
    ('LLM 应用开发', 'Prompt 工程、Schema 设计、结构化 JSON、Planner/Writer/Reviewer/Reviser、评审修订循环、bad case 分析和生成护栏'),
    ('工程质量与工具', 'Git/GitHub、Fake 依赖、Golden 样本、离线评测、A/B 对比、Pytest 思维、Docker/Compose 基础、Markdown/Word 导出'),
]
for head, body in skills:
    story.append(Paragraph(f'<font name="SimHei">{head}：</font>{body}', styles['skill_b']))

story += section('工作 / 实习经历')
story.append(header_row('科大讯飞 | 工作流编排工程师', '2026.09 - 2026.11'))
story.append(Spacer(1, 1.5))
story += bullets([
    '参与招投标智能编写应用的需求梳理和 MVP 开发，明确单文件标书、补遗/更正公告等场景的输入输出、严肃生成约束和功能边界。',
    '参与 PDF 解析、LLM 结构化抽取、向量入库、章节规划、正文生成、语义评审、有限修订和 Word 导出，掌握 RAG 应用从数据到生成的完整链路。',
    '使用预定义函数节点组织多角色 LLM 工作流，并通过 Prompt 约束、引用规则、占位符和风险报告降低模型虚构、乱引用和自动决策风险。',
    '配合 FastAPI、Celery、Redis 处理长任务异步执行、状态查询和章节并发，跟进非法 JSON、输出截断、检索为空、修订次数失效等问题。',
])
story.append(Spacer(1, 1.5))
story.append(header_row('数浪科技有限公司 | 电子商务 / AI效能部 | IT技术支持', '2025.07 - 2025.12'))
story.append(Spacer(1, 1.5))
story += bullets([
    '使用 Coze 搭建 Pinterest 内容运营工作流，串联选题、配文、图片生成和定时发布节点，完成流程配置、调试和问题排查。',
    '参与 Shopify 独立站基础配置，并根据业务反馈调整提示词和工作流节点，积累 AIGC 工具在真实运营场景中的落地经验。',
])

story += section('项目经历')
story.append(Paragraph(
    f'作品集：<link href="{WORKS_URL}" color="#0a58ca"><u>{WORKS_URL}</u></link>（个人重构）',
    styles['linkline'],
))
story.append(header_row('招标文件智能解析与投标文件辅助编制系统', '2026.09 - 2026.11'))
story.append(Paragraph('技术栈：Python、FastAPI、Celery、Redis、Chroma、MinerU/PyMuPDF、Embedding、LLM JSON、Prompt 工程、规则校验', styles['sub']))
story += bullets([
    '主链路：PDF 上传 -> MinerU/PyMuPDF 解析 -> LLM 按 Schema 抽取 -> Embedding/Chroma 入库 -> Planner 规划 -> Writer 生成 -> Reviewer/Reviser 评审修订 -> Word 导出。',
    'RAG 护栏：章节感知分块并设置 top-k 检索；无检索时禁止新增引用，通过 CITE_EMPTY、CITE_OUT_OF_RANGE、CITE_DOC_MISMATCH 等规则拦截无效引用。',
    '结构化容错：统一使用 extract_json 处理代码围栏和花括号截取；Planner 解析失败走确定性兜底大纲，Reviewer 解析失败降级 0 分并交给修订上限控制。',
    '异步与并发：FastAPI 只负责上传、入队和状态查询，Celery/Redis 执行解析、抽取、入库和写作长任务；章节线程池并发后按序号组装，避免章节乱序。',
    '评测与迭代：基于 Fake ModelCaller、Fake Retriever、固定夹具和合成 Golden 样本做离线评测，覆盖抽取 P/R/F1、单轮生成与评审修订 A/B 两臂，保证测试可复现。',
    '边界控制：多文件/补遗能力按方案设计和部分联调如实表述，冲突或过期片段不进入检索，歧义内容进入人工确认，不夸大为完整生产级系统。',
])

story += section('教育经历')
story.append(header_row('珠海科技学院 | 计算机科学与技术 | 本科', '2021.09 - 2025.06'))
story.append(Spacer(1, 1.5))
story += bullets([
    '专业排名前 10%；CET-4；主修课程：数据结构与算法、数据库概论、人工智能基础、深度学习与 PyTorch。',
])

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('SimSun', 7.5)
    canvas.setFillColor(GRAY)
    canvas.drawCentredString(A4[0] / 2, 16, 'ChenJson - AI应用开发工程师简历  第 1 页')
    canvas.restoreState()

# 默认覆盖仓库内简历文件（文件名保持 resume.pdf 不变，profile.yml 的 resumeUrl 无需改动）
_default_out = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'resume.pdf'))
out = sys.argv[1] if len(sys.argv) > 1 else _default_out
doc = BaseDocTemplate(
    out, pagesize=A4,
    leftMargin=40, rightMargin=40, topMargin=30, bottomMargin=26,
    title='ChenJson - AI应用开发工程师简历', author='ChenJson',
)
frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id='main',
              leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
doc.addPageTemplates([PageTemplate(id='one', frames=[frame], onPage=footer)])
doc.build(story)
print('built', out)