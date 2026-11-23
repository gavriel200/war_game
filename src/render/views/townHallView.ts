import { Group, Mesh } from 'three';
import { BUILDING_DEFS } from '../../sim/config';
import { terrainHeight } from '../../sim/terrain';
import type { Building } from '../../sim/types';
import type { World } from '../../sim/world';
import type { LevelDressing, LevelStyle } from '../catalog/levelKit';
import type { TownHallModel, TownHallVariant } from '../catalog/townHalls';
import type { FlagModel, FlagVariant } from '../catalog/flags';
import { HALL_FLAG_SPOT } from '../catalog/townHallLevels';
import type { BuildingFrame, BuildingView } from './constructionView';
import { SelectionRing } from './selectionRing';

export class TownHallView implements BuildingView {
  readonly root = new Group();
  /** Raycast target; carries `userData.entityId`. */
  readonly pickTarget: Group;
  private readonly model: TownHallModel;
  private readonly ring: SelectionRing;
  /** What the hall gains with its levels (a wing, a tower), switched by `building.level`. */
  private readonly levels: LevelDressing;
  /** The base flag by the front (its own pick; the player can switch it: setFlag). */
  private flag: FlagModel;
  private readonly teamColor: number;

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
    this.pickTarget = this.model.root;
    this.pickTarget.userData['entityId'] = building.id;
    this.pickTarget.userData['pickKind'] = 'building';
    this.ring = new SelectionRing(BUILDING_DEFS[building.kind].radius + 1.3, teamColor);
    this.root.add(this.model.root, this.ring.root);
    const { x, z } = building.pos;
    this.root.position.set(x, terrainHeight(world.terrain, x, z), z);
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

  update(building: Building, _world: World, f: BuildingFrame): void {
    this.model.setWoodStock(building.store.wood);
    this.levels.setLevel(building.level, building.upgrade !== null);
    this.flag.setLevel(building.level);
    this.flag.animate(f.time);
    this.ring.update(f.ring, f.time);
  }
}
