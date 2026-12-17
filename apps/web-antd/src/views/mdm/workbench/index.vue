<script lang="ts" setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import {
  Button,
  Card,
  Col,
  message,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
} from 'ant-design-vue';

import { TARGETS } from '#/mdm/constants';
import { useMdmStore } from '#/mdm/store';

import MdmPage from '../components/MdmPage.vue';

const store = useMdmStore();
const router = useRouter();

const cards = computed(() => {
  const metric = store.metrics;
  return [
    {
      label: '建码线上化率',
      pass: metric.onlineRate >= TARGETS.online,
      suffix: '%',
      target: '100%',
      value: store.pct(metric.onlineRate),
    },
    {
      label: '编码覆盖率',
      pass: metric.coverRate >= TARGETS.cover,
      suffix: '%',
      target: '100%',
      value: store.pct(metric.coverRate),
    },
    {
      label: '重复主档数',
      pass: metric.dup === TARGETS.dup,
      suffix: '',
      target: '0',
      value: metric.dup,
    },
    {
      label: '主档完整率',
      pass: metric.completeRate >= TARGETS.complete,
      suffix: '%',
      target: '≥ 98%',
      value: store.pct(metric.completeRate),
    },
    {
      label: '回执一致率',
      pass: metric.consistency >= TARGETS.consistency,
      suffix: '%',
      target: '≥ 99%',
      value: store.pct(metric.consistency),
    },
    {
      label: '工单按时完成率',
      pass: metric.slaRate >= TARGETS.sla,
      suffix: '%',
      target: '≥ 90%',
      value: store.pct(metric.slaRate),
    },
    {
      label: '分发回执率',
      pass: metric.receiptRate >= TARGETS.receipt,
      suffix: '%',
      target: '≥ 95%',
      value: store.pct(metric.receiptRate),
    },
  ];
});

const approving = computed(() =>
  store.db.changeOrders.filter((item) => item.status === 'approving'),
);
const openTickets = computed(() =>
  store.db.workOrders.filter((item) =>
    ['escalated', 'open', 'review_domain', 'review_mdm'].includes(item.status),
  ),
);

function reset() {
  message.success(store.resetDemo().message);
}
</script>

<template>
  <MdmPage
    description="销售域以产品 SKU 直达 MSKU。交付履约域按供货关系派生供应链 SKU。基础生命周期只挂产品 SKU。"
    title="治理工作台"
  >
    <Card class="mb-4" title="商品中心架构">
      <div class="mdm">
        <div class="band">
          <div class="tag">消费系统</div>
          <div class="grid g4">
            <div class="box">
              <b>营销渠道</b><span>按产品 SKU 映射 MSKU</span>
            </div>
            <div class="box">
              <b>关务 / 零售</b><span>按产品 SKU 取数</span>
            </div>
            <div class="box">
              <b>采购 / 仓储</b><span>按供货关系映射供应链 SKU</span>
            </div>
            <div class="box">
              <b>电商中台</b><span>MSKU 映射规则归属渠道中台</span>
            </div>
          </div>
        </div>
        <div class="linkbar">
          销售域及其他非交付领域按产品 SKU 取数 · 交付履约域映射供应链 SKU
        </div>
        <div class="band platform">
          <div class="tag">商品中心</div>
          <div class="plat">
            <div class="lanes">
              <div class="lane">
                <div class="ltag">销售域 · LTC</div>
                <div class="chain">
                  <div class="box"><b>SPU</b><span>一类商品</span></div>
                  <div class="join">1:N</div>
                  <div class="box sku">
                    <b>产品 SKU</b><span>唯一主码</span>
                  </div>
                  <div class="join">1:N</div>
                  <div class="box"><b>MSKU</b><span>店铺 + 站点唯一</span></div>
                </div>
                <p>不设供应链 SKU。产品 SKU 直达 MSKU。</p>
              </div>
              <div class="lane">
                <div class="ltag fulfill">交付履约域</div>
                <div class="chain">
                  <div class="box"><b>SPU</b><span>一类商品</span></div>
                  <div class="join">1:N</div>
                  <div class="box sku">
                    <b>产品 SKU</b><span>唯一主码</span>
                  </div>
                  <div class="join">1:N</div>
                  <div class="box dash">
                    <b>供应链 SKU</b><span>供货关系派生</span>
                  </div>
                  <div class="join">关联</div>
                  <div class="box"><b>MSKU</b><span>按营销需求关联</span></div>
                </div>
                <p>必挂产品 SKU。一家多供，箱规与报价各自独立。</p>
              </div>
            </div>
            <div class="grid g5">
              <div class="box sm">类型与类目</div>
              <div class="box sm">字段模板</div>
              <div class="box sm">编码规则</div>
              <div class="box sm">单位转换</div>
              <div class="box sm">供货信息</div>
              <div class="box sm">建码审批</div>
              <div class="box sm">页签补充</div>
              <div class="box sm">主档变更</div>
              <div class="box sm">生命周期</div>
              <div class="box sm">发布分发</div>
            </div>
          </div>
        </div>
        <div class="linkbar">源头定义进入中心，中心不另起一套标准</div>
        <div class="band source">
          <div class="tag">数据来源</div>
          <div class="grid g2">
            <div class="box">
              <b>PLM</b>
              <span>
                产研类仅同步：成品 /
                整机、半成品、原材料、结构件。中心不新建、不改编码
              </span>
            </div>
            <div class="box">
              <b>SRM</b>
              <span>
                非产研仍在商品中心按原流程创建。页面提供 SRM
                创建入口，创建后汇入同一主档
              </span>
            </div>
          </div>
        </div>
        <div class="rule">
          成品进入销售编码链。半成品、原材料、结构件经 BOM
          关联所属成品，不进入销售链。挂接粒度待详设确认。基础生命周期只挂产品
          SKU。
        </div>
      </div>
    </Card>

    <Row :gutter="[16, 16]">
      <Col v-for="card in cards" :key="card.label" :lg="6" :sm="12" :xs="24">
        <Card size="small">
          <Statistic
            :suffix="card.suffix"
            :title="card.label"
            :value="card.value"
          />
          <div class="mt-2 flex items-center justify-between">
            <span class="text-xs opacity-60">目标 {{ card.target }}</span>
            <Tag :color="card.pass ? 'green' : 'red'">
              {{ card.pass ? '达标' : '未达标' }}
            </Tag>
          </div>
        </Card>
      </Col>
      <Col :lg="6" :sm="12" :xs="24">
        <Card size="small" title="权威产品 SKU">
          <Statistic :value="store.metrics.skuCount" suffix="个" />
          <div class="mt-3">
            <Button size="small" @click="reset">恢复演示数据</Button>
          </div>
        </Card>
      </Col>
    </Row>

    <Row class="mt-4" :gutter="[16, 16]">
      <Col :lg="14" :xs="24">
        <Card title="可以马上演练的四条链路">
          <ol class="list-decimal space-y-2 pl-5 text-sm leading-6">
            <li>切到陈航，在我的审批里通过「莫代尔家居服」产研接入。</li>
            <li>
              切到何清、赵磊分别会签吸奶器白色款，再切回陈航复核。通过前主档不变。
            </li>
            <li>
              切到苏敏，补齐温奶器认证引用并提交；陈航做主数据复核后回写。
            </li>
            <li>打开分发任务，给关务登记回执。不一致会自动转差异工单。</li>
          </ol>
          <Space class="mt-4" wrap>
            <Button type="primary" @click="router.push('/mdm/product/wizard')">
              SKU 创建
            </Button>
            <Button @click="router.push('/mdm/approval/inbox')">
              我的审批
            </Button>
            <Button @click="router.push('/mdm/ticket/list')">工单</Button>
            <Button @click="router.push('/mdm/sync/distribute')">分发</Button>
          </Space>
        </Card>
      </Col>
      <Col :lg="10" :xs="24">
        <Card title="系统边界">
          <p class="text-sm leading-6">
            本平台管理商品与物料。工单只做补录，建码与变更走审批。基础生命周期只挂产品
            SKU，各域业务状态映射回基础生命周期。
          </p>
          <p class="mt-2 text-sm leading-6">
            不承载交易订单、定价促销、库存分配与履约结算。库存出入库由后台按供货关系映射供应链
            SKU。组织、人员、客户、财务科目只引用编码。
          </p>
        </Card>
      </Col>
    </Row>

    <Row class="mt-4" :gutter="[16, 16]">
      <Col :lg="12" :xs="24">
        <Card title="审批中的变更">
          <Table
            :data-source="approving"
            :pagination="false"
            row-key="id"
            size="small"
          >
            <Table.Column data-index="id" title="单号" width="110" />
            <Table.Column data-index="title" title="标题" />
            <Table.Column data-index="targetCode" title="对象" width="140" />
          </Table>
        </Card>
      </Col>
      <Col :lg="12" :xs="24">
        <Card title="未关闭工单">
          <Table
            :data-source="openTickets"
            :pagination="false"
            row-key="id"
            size="small"
          >
            <Table.Column data-index="id" title="单号" width="110" />
            <Table.Column data-index="title" title="标题" />
            <Table.Column data-index="status" title="状态" width="120" />
          </Table>
        </Card>
      </Col>
    </Row>
  </MdmPage>
</template>

<style scoped>
.mdm {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  color: #16324f;
  background: #f3f7fc;
  border-radius: 10px;
}

.band {
  display: grid;
  grid-template-columns: 36px 1fr;
  gap: 8px;
  align-items: stretch;
}

.tag {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 650;
  color: #fff;
  letter-spacing: 0.18em;
  background: #1d4f91;
  border-radius: 6px;
  writing-mode: vertical-rl;
}

.platform .tag {
  background: #0e6cbd;
}

.source .tag {
  background: #1f7a4d;
}

.plat {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  background: #e7f1fb;
  border: 1px solid #c5daf3;
  border-radius: 8px;
}

.grid {
  display: grid;
  gap: 8px;
}

.g4 {
  grid-template-columns: repeat(4, 1fr);
}

.g5 {
  grid-template-columns: repeat(5, 1fr);
}

.g2 {
  grid-template-columns: 1fr 1fr;
}

.lanes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.lane {
  padding: 8px;
  background: #f7fbff;
  border: 1px solid #d3e4f6;
  border-radius: 8px;
}

.lane p {
  margin: 6px 0 0;
  font-size: 12px;
  color: #4d647c;
  text-align: left;
}

.ltag {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #1d4f91;
}

.ltag.fulfill {
  color: #1f7a4d;
}

.chain {
  display: grid;
  grid-template-columns: 1fr 36px 1.15fr 36px 1fr 36px 1fr;
  gap: 4px;
  align-items: stretch;
}

.lane:first-child .chain {
  grid-template-columns: 1fr 36px 1.15fr 36px 1fr;
}

.box {
  padding: 8px 10px;
  text-align: center;
  background: #fff;
  border: 1px solid #b9d2ee;
  border-radius: 6px;
}

.box b {
  display: block;
  font-size: 14px;
  color: #1d4f91;
}

.box span,
.box.sm {
  font-size: 12px;
  line-height: 1.4;
  color: #4d647c;
}

.box.sm {
  padding: 7px 6px;
  font-weight: 600;
  color: #1d4f91;
  background: #f7fbff;
}

.sku {
  background: #fff6ee;
  border: 1.5px solid #e07a2f;
}

.sku b {
  color: #c45c12;
}

.dash {
  background: #f3faf6;
  border-color: #1f7a4d;
  border-style: dashed;
}

.dash b {
  color: #1f7a4d;
}

.join {
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  color: #0e6cbd;
}

.linkbar,
.rule {
  font-size: 12px;
  color: #4d647c;
  text-align: center;
}

.rule {
  margin-top: 2px;
  font-weight: 600;
  color: #1d4f91;
}

@media (max-width: 1100px) {
  .g4,
  .g5,
  .lanes,
  .chain,
  .lane:first-child .chain {
    grid-template-columns: 1fr 1fr;
  }

  .join {
    display: none;
  }
}
</style>
