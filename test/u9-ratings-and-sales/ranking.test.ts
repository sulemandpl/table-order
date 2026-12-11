// U9 today's ranking (BR28.1, BR28.2): score, the 2-rating floor, ties, both lists and "Not enough ratings yet".
import { describe, expect, it } from 'vitest';
import { rank, scoreOf, type DishCounts } from '../../server/components/ratings/ranking.ts';

const dish = (name: string, happy: number, neutral: number, unhappy: number): DishCounts => ({
  itemId: name.toLowerCase().replace(/ /g, '-'),
  name,
  happy,
  neutral,
  unhappy,
});

const names = (list: Array<{ name: string }>) => list.map((d) => d.name);

describe('Today ranking (U9, BR28)', () => {
  it('scores a dish as happy share minus unhappy share, from -1 to 1', () => {
    expect(scoreOf(dish('Fresh Lemonade', 3, 2, 0))).toMatchObject({ total: 5, score: 0.6, ranked: true });
    expect(scoreOf(dish('Chicken Burger', 1, 0, 3))).toMatchObject({ total: 4, score: -0.5 });
    expect(scoreOf(dish('Garden Soup', 1, 0, 1)).score).toBe(0);
    expect(scoreOf(dish('Crispy Calamari', 4, 0, 0)).score).toBe(1);
  });

  it('ranks only dishes with 2 or more ratings; a single rating is listed but never ranked', () => {
    const result = rank([dish('Lemon Cheesecake', 1, 0, 0), dish('Crispy Calamari', 2, 0, 0), dish('Iced Coffee', 0, 1, 1)]);
    expect(result.dishes.map((d) => [d.name, d.ranked])).toEqual([
      ['Crispy Calamari', true],
      ['Iced Coffee', true],
      ['Lemon Cheesecake', false],
    ]);
    expect(names(result.best)).not.toContain('Lemon Cheesecake');
    expect(names(result.worst)).not.toContain('Lemon Cheesecake');
  });

  it('breaks a tied score by more ratings, then by name', () => {
    const result = rank([dish('Margherita Pizza', 2, 0, 0), dish('Crispy Calamari', 4, 0, 0), dish('Fresh Lemonade', 2, 0, 0), dish('Garden Soup', 0, 0, 2)]);
    expect(names(result.best)).toEqual(['Crispy Calamari', 'Fresh Lemonade', 'Margherita Pizza']);
    expect(names(result.worst)).toEqual(['Garden Soup', 'Crispy Calamari', 'Fresh Lemonade']);
  });

  it('with exactly 2 ranked dishes, both lists show both dishes', () => {
    const result = rank([dish('Crispy Calamari', 2, 0, 0), dish('Chicken Burger', 0, 0, 2)]);
    expect(result.enoughRatings).toBe(true);
    expect(names(result.best)).toEqual(['Crispy Calamari', 'Chicken Burger']);
    expect(names(result.worst)).toEqual(['Chicken Burger', 'Crispy Calamari']);
  });

  it('with fewer than 2 ranked dishes: not enough ratings, and both lists empty', () => {
    const one = rank([dish('Crispy Calamari', 2, 0, 0), dish('Iced Coffee', 0, 1, 0)]);
    expect(one).toMatchObject({ enoughRatings: false, best: [], worst: [] });
    expect(one.dishes).toHaveLength(2);
    expect(rank([])).toEqual({ dishes: [], best: [], worst: [], enoughRatings: false });
  });

  it('keeps 3 in each list, matching the mockup: best and worst 3 of 5 ranked dishes', () => {
    const result = rank([
      dish('Chicken Burger', 1, 0, 3),
      dish('Crispy Calamari', 4, 0, 0),
      dish('Fresh Lemonade', 3, 2, 0),
      dish('Garden Soup', 1, 0, 1),
      dish('Margherita Pizza', 2, 0, 1),
      dish('Lemon Cheesecake', 1, 0, 0),
    ]);
    expect(names(result.best)).toEqual(['Crispy Calamari', 'Fresh Lemonade', 'Margherita Pizza']);
    expect(names(result.worst)).toEqual(['Chicken Burger', 'Garden Soup', 'Margherita Pizza']);
  });

  it('puts a dish rated only unhappy at the bottom with score -1', () => {
    const result = rank([dish('Iced Coffee', 0, 0, 3), dish('Garden Soup', 0, 2, 0), dish('Crispy Calamari', 2, 0, 0)]);
    expect(result.worst[0]).toMatchObject({ name: 'Iced Coffee', score: -1, total: 3 });
    expect(result.best[result.best.length - 1].name).toBe('Iced Coffee');
  });
});
