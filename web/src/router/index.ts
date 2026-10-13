import { createRouter, createWebHistory } from 'vue-router'
import Layout from '../layout/Layout.vue'
import ChatView from '../views/ChatView.vue'
import ImageView from '../views/ImageView.vue'
import StockView from '../views/StockView.vue'
import WeaponView from '../views/WeaponView.vue'
import MusicView from '../views/MusicView.vue'
import RagView from '../views/RagView.vue'

const routes = [
  {
    path: '/',
    component: Layout,
    redirect: '/chat',
    children: [
      {
        path: 'chat',
        name: 'Chat',
        component: ChatView,
        meta: { title: 'AI 智能客服', icon: 'ChatDotRound' },
      },
      {
        path: 'image',
        name: 'Image',
        component: ImageView,
        meta: { title: 'AI 生图', icon: 'Picture' },
      },
      {
        path: 'rag',
        name: 'Rag',
        component: RagView,
        meta: { title: '文档问答', icon: 'Collection' },
      },
      {
        path: 'stock',
        name: 'Stock',
        component: StockView,
        meta: { title: '股票行情', icon: 'TrendCharts', group: '数据查询' },
      },
      {
        path: 'weapon',
        name: 'Weapon',
        component: WeaponView,
        meta: { title: '武器图鉴', icon: 'Aim', group: '数据查询' },
      },
      {
        path: 'music',
        name: 'Music',
        component: MusicView,
        meta: { title: '音乐搜索', icon: 'Headset', group: '数据查询' },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
