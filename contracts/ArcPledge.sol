// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract ArcPledge {
    struct Campaign {
        address creator;
        string title;
        string description;
        uint256 goal;
        uint256 raised;
        uint256 deadline;
        bool withdrawn;
        uint256 createdAt;
    }

    Campaign[] public campaigns;
    mapping(uint256 => mapping(address => uint256)) public contributions;

    event CampaignCreated(uint256 indexed id, address creator, string title, uint256 goal);
    event Contributed(uint256 indexed id, address contributor, uint256 amount);
    event Withdrawn(uint256 indexed id, uint256 amount);
    event Refunded(uint256 indexed id, address contributor, uint256 amount);

    function create(string calldata title, string calldata desc, uint256 goal, uint256 durationDays) external {
        require(goal > 0, "Goal required");
        require(durationDays > 0 && durationDays <= 90, "1-90 days");
        campaigns.push(Campaign(msg.sender, title, desc, goal, 0, block.timestamp + durationDays * 1 days, false, block.timestamp));
        emit CampaignCreated(campaigns.length - 1, msg.sender, title, goal);
    }

    function contribute(uint256 id) external payable {
        Campaign storage c = campaigns[id];
        require(block.timestamp < c.deadline, "Campaign ended");
        require(msg.value > 0, "Amount required");
        contributions[id][msg.sender] += msg.value;
        c.raised += msg.value;
        emit Contributed(id, msg.sender, msg.value);
    }

    function withdraw(uint256 id) external {
        Campaign storage c = campaigns[id];
        require(msg.sender == c.creator, "Not creator");
        require(c.raised >= c.goal, "Goal not met");
        require(!c.withdrawn, "Already withdrawn");
        c.withdrawn = true;
        (bool ok,) = payable(c.creator).call{value: c.raised}("");
        require(ok, "Transfer failed");
        emit Withdrawn(id, c.raised);
    }

    function refund(uint256 id) external {
        Campaign storage c = campaigns[id];
        require(block.timestamp >= c.deadline, "Not ended");
        require(c.raised < c.goal, "Goal was met");
        uint256 amount = contributions[id][msg.sender];
        require(amount > 0, "Nothing to refund");
        contributions[id][msg.sender] = 0;
        (bool ok2,) = payable(msg.sender).call{value: amount}("");
        require(ok2, "Refund failed");
        emit Refunded(id, msg.sender, amount);
    }

    function getCampaign(uint256 id) external view returns (Campaign memory) { return campaigns[id]; }
    function getContribution(uint256 id, address user) external view returns (uint256) { return contributions[id][user]; }
    function totalCampaigns() external view returns (uint256) { return campaigns.length; }
}
