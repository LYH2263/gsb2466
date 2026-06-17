import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../index.js';
import jwt from 'jsonwebtoken';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

const configSchema = z.object({
  cashTarget: z.number().min(0).max(100),
  longTermInvestTarget: z.number().min(0).max(100),
  stableBondTarget: z.number().min(0).max(100)
}).refine((data) => {
  const sum = data.cashTarget + data.longTermInvestTarget + data.stableBondTarget;
  return Math.abs(sum - 100) < 0.05;
}, {
  message: '目标占比之和必须为 100%'
});

function authMiddleware(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未提供访问令牌' });
  }

  const token = authHeader.substring(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ error: '访问令牌无效或已过期' });
  }
}

router.get('/', authMiddleware, async (req: any, res) => {
  try {
    const config = await prisma.allocationConfig.findUnique({
      where: { userId: req.userId }
    });

    if (!config) {
      return res.json({ config: null });
    }

    res.json({
      config: {
        id: config.id,
        cashTarget: Number(config.cashTarget),
        longTermInvestTarget: Number(config.longTermInvestTarget),
        stableBondTarget: Number(config.stableBondTarget),
        createdAt: config.createdAt,
        updatedAt: config.updatedAt
      }
    });
  } catch (error) {
    console.error('Get allocation config error:', error);
    res.status(500).json({ error: '获取配置失败' });
  }
});

router.put('/', authMiddleware, async (req: any, res) => {
  try {
    const data = configSchema.parse(req.body);

    const config = await prisma.allocationConfig.upsert({
      where: { userId: req.userId },
      update: {
        cashTarget: data.cashTarget,
        longTermInvestTarget: data.longTermInvestTarget,
        stableBondTarget: data.stableBondTarget
      },
      create: {
        userId: req.userId,
        cashTarget: data.cashTarget,
        longTermInvestTarget: data.longTermInvestTarget,
        stableBondTarget: data.stableBondTarget
      }
    });

    res.json({
      message: '配置已保存',
      config: {
        id: config.id,
        cashTarget: Number(config.cashTarget),
        longTermInvestTarget: Number(config.longTermInvestTarget),
        stableBondTarget: Number(config.stableBondTarget),
        createdAt: config.createdAt,
        updatedAt: config.updatedAt
      }
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    console.error('Save allocation config error:', error);
    res.status(500).json({ error: '保存配置失败' });
  }
});

export default router;
