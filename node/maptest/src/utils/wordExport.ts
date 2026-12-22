import type { PersonRecord } from '../types/street'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function downloadSpecialPeopleWord(people: PersonRecord[], title = '特殊人群登记表') {
  const rows = people
    .map(
      (person, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(person.name)}</td>
          <td>${escapeHtml(person.address)}</td>
          <td>${escapeHtml(person.specialTags.join('、') || '无')}</td>
          <td>${escapeHtml(person.disability || '无')}</td>
          <td>${escapeHtml(person.guardian || '无')}</td>
          <td>${escapeHtml(person.guardianPhone || person.phone || '无')}</td>
        </tr>`,
    )
    .join('')

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: "SimSun", serif; }
          h1 { text-align: center; font-size: 20px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #333; padding: 6px; font-size: 12px; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(title)}</h1>
        <p>生成时间：${new Date().toLocaleString('zh-CN')}</p>
        <table>
          <thead>
            <tr>
              <th>序号</th>
              <th>姓名</th>
              <th>住址</th>
              <th>人员类别</th>
              <th>残疾情况</th>
              <th>监护人</th>
              <th>联系电话</th>
            </tr>
          </thead>
          <tbody>${rows || '<tr><td colspan="7">暂无数据</td></tr>'}</tbody>
        </table>
      </body>
    </html>
  `

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${title}.doc`
  link.click()
  URL.revokeObjectURL(url)
}
