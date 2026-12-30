# TaxCheck

2026 年美国 W-2 工资税费互动图。覆盖全美 50 州、华盛顿特区和纽约市，共 53 个选项，含住新泽西、在纽约州工作的情况。年薪上限 200 万美元。

- 移动鼠标查看各地读数，点击图表锁定或恢复跟随。手机轻触或左右拖动选定。悬停地区卡片可突出显示曲线。
- 上方只列已选地区，点 × 移除。点「添加地区」打开选择器，可按州名、英文名或缩写搜索，也可按区域全选或一次加入免州税的州。选得较多时卡片会折叠。
- 选择单身、夫妻合报或同时查看。合报时可调工资比例。
- 图下选择一个地区查看积分。蓝色面积是连续税费，加上已跨过的橙色增税门槛即为全年税费。绿色为到手部分，计算最终到手额时扣除一次性增税和超过 100% 的红色部分。公式显示金额已取整。
- 边际税率拆解包含联邦税（含 SALT 递减）、州税（含纽约州追回）、地方税、FICA 和州保险。末列是全年累计税费。
- 到手对比和税费明细可按年或月均显示，也可导出 CSV。点表头排序。年薪和设置随时写入 URL 片段，刷新或收藏可恢复，分享链接使用同一格式。
- 无外部依赖，计算在浏览器中完成。

## 本地开发

在项目根目录执行 `python3 -m http.server 8080 --directory public`，访问 http://localhost:8080/ 。

使用 Node.js 22 或更新版本执行 `node --test tests.mjs`。测试覆盖全部地区、两种身份、SALT 递减、社保上限、跨州抵免、边际税率拆解及积分与全年税额的一致性。

## 计算与发布

`public/tax.mjs` 包含税表、计算逻辑和分段节点。默认假设合资格 SALT 支出可抵满额度，与联邦标准扣除择高。可在设置中改用标准扣除。跨州工作假设全部工资源自纽约州。CT 税表中的分档跳增按连续比例估算。仅估算雇员端税费，未计其他抵免和扣除。官方链接见网页「计算说明与来源」。

`public/states.mjs` 是其余 44 个地区的税表数据，字段说明写在文件里。分享链接按位置记录地区，新地区只能加在末尾。

MD 含巴尔的摩县级税 3.20%，IN 含马里昂县 2.02%，其他州的地方所得税没有计入。

`public/app.mjs` 负责图表及交互。网站无需构建。

## 自动部署

推送到 `main` 后，[GitHub Actions](https://github.com/HansSJTU/tax-check/actions/workflows/deploy.yml) 会先做语法检查并执行测试。通过后，Wrangler 将 `public/` 发布到 [taxcheck-us.pages.dev](https://taxcheck-us.pages.dev/)。功能分支不会更新正式站。要重新发布，请在 Actions 的 **Deploy TaxCheck** 中选择 **Run workflow** 并指定 `main`。

在仓库 **Settings → Secrets and variables → Actions** 中维护部署配置。

- Variables 中的 `CLOUDFLARE_ACCOUNT_ID` 指向托管 taxcheck-us 的 Cloudflare 账号。
- Secrets 中的 `CLOUDFLARE_API_TOKEN` 使用该账号的 Cloudflare Pages 编辑权限。轮换令牌后更新此项即可。

## 许可证

[MIT](LICENSE)
