import type { Group } from 'three';
import { Mesh } from 'three';
import type { Building } from '../../sim/types';
import type { World } from '../../sim/world';
import type { LevelDressing, LevelStyle } from '../catalog/levelKit';
import type { TownHallModel, TownHallVariant } from '../catalog/townHalls';
import type { FlagModel, FlagVariant } from '../catalog/flags';
import { HALL_FLAG_SPOT } from '../catalog/townHallLevels';
import { type BuildingFrame, type BuildingView, ConstructionView } from './constructionView';

/**
 * The town hall: the picked hall, its level dressing (a wing, a tower) and the base flag. A hall
 * being founded (a new game) rises like any other site (ConstructionView: the model grows with the
 * work, the wood brought shows beside it, a bar shows progress); a built one is shown at once.
 */
export class TownHallView implements BuildingView {
  readonly root: Group;
  /** Raycast target; carries `userData.entityId`. */
  readonly pickTarget: Group;
  private readonly model: TownHallModel;
  /** What the hall gains with its levels (a wing, a tower), switched by `building.level`. */
  private readonly levels: LevelDressing;
  /** The base flag by the front (its own pick; the player can switch it: setFlag). */
  private flag: FlagModel;
  private readonly teamColor: number;
  private readonly site: ConstructionView;

  constructor(
    building: Building,
    world: World,
    variant: TownHallVariant,
    levels: LevelStyle,
    flag: FlagVariant,
    teamColor: number,
  ) {
    this.teamColor = teamColor;
    this.model = variant.build(teamColor);
    this.levels = levels.build(teamColor);
    this.model.root.add(this.levels.root);
    this.flag = flag.build(teamColor);
    this.flag.root.position.set(HALL_FLAG_SPOT.x, 0, HALL_FLAG_SPOT.z);
    this.model.root.add(this.flag.root);
    this.levels.setLevel(building.level, false);
    this.site = new ConstructionView(building, world, this.model.root, teamColor, (b, _w, time) => {
      this.model.setWoodStock(b.store.wood);
      this.levels.setLevel(b.level, b.upgrade !== null);
      this.flag.setLevel(b.level);
      this.flag.animate(time);
    });
    this.root = this.site.root;
    this.pickTarget = this.model.root;
  }

  /** Swaps the base flag for another look (the player's banner choice). */
  setFlag(flag: FlagVariant): void {
    this.model.root.remove(this.flag.root);
    this.flag.root.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.flag = flag.build(this.teamColor);
    this.flag.root.position.set(HALL_FLAG_SPOT.x, 0, HALL_FLAG_SPOT.z);
    this.model.root.add(this.flag.root);
  }

  update(building: Building, world: World, f: BuildingFrame): void {
    this.site.update(building, world, f);
  }
}
