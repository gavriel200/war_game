import { Group } from 'three';
import { BUILDING_DEFS } from '../../sim/config';
import { terrainHeight } from '../../sim/terrain';
import type { Building } from '../../sim/types';
import type { World } from '../../sim/world';
import type { LevelDressing, LevelStyle } from '../catalog/levelKit';
import type { TownHallModel, TownHallVariant } from '../catalog/townHalls';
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

  constructor(
    building: Building,
    world: World,
    variant: TownHallVariant,
    levels: LevelStyle,
    teamColor: number,
  ) {
    this.model = variant.build(teamColor);
    this.levels = levels.build(teamColor);
    this.model.root.add(this.levels.root);
    this.pickTarget = this.model.root;
    this.pickTarget.userData['entityId'] = building.id;
    this.pickTarget.userData['pickKind'] = 'building';
    this.ring = new SelectionRing(BUILDING_DEFS[building.kind].radius + 1.3, teamColor);
    this.root.add(this.model.root, this.ring.root);
    const { x, z } = building.pos;
    this.root.position.set(x, terrainHeight(world.terrain, x, z), z);
  }

  update(building: Building, _world: World, f: BuildingFrame): void {
    this.model.setWoodStock(building.store.wood);
    this.levels.setLevel(building.level, building.upgrade !== null);
    this.ring.update(f.ring, f.time);
  }
}
