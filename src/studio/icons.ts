// Icons for layers and map travellers (lucide, ISC licence).
import {
  Anchor, Banknote, Biohazard, Bomb, BookOpen, Camera, Castle, Check, Church, Clock, Coins, Compass, Crown, Factory, Feather, Flag, Flame, Gavel, Gem, Globe,
  Handshake, Heart, Hourglass, House, Landmark, Lightbulb, Map as MapIcon, Megaphone, Newspaper, Plane, Radio, Scale, ScrollText, Search, Shield, Ship, Skull, Star, Swords,
  TrainFront, TrendingDown, TrendingUp, TriangleAlert, Truck, Tv, User, Users, Vote, Wheat, X, Zap, CircleQuestionMark, type LucideIcon,
} from "lucide-react";
import type { iconNames } from "./schema";

export const icons: Record<(typeof iconNames)[number], LucideIcon> = {
  crown: Crown, swords: Swords, shield: Shield, ship: Ship, anchor: Anchor, train: TrainFront, plane: Plane, truck: Truck, factory: Factory, landmark: Landmark,
  castle: Castle, church: Church, coins: Coins, banknote: Banknote, gem: Gem, wheat: Wheat, scroll: ScrollText, book: BookOpen, feather: Feather, gavel: Gavel,
  scale: Scale, vote: Vote, flag: Flag, globe: Globe, compass: Compass, map: MapIcon, bomb: Bomb, flame: Flame, skull: Skull, biohazard: Biohazard,
  handshake: Handshake, megaphone: Megaphone, newspaper: Newspaper, radio: Radio, tv: Tv, camera: Camera, search: Search, lightbulb: Lightbulb, clock: Clock,
  hourglass: Hourglass, trendUp: TrendingUp, trendDown: TrendingDown, users: Users, user: User, home: House, zap: Zap, star: Star, heart: Heart,
  question: CircleQuestionMark, alert: TriangleAlert, check: Check, x: X,
};
