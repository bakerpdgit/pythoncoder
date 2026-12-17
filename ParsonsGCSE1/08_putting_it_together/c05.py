temperature = float(input("Temperature 1: "))
highest = temperature
lowest = temperature
# start
for day in range(2, 6):
    temperature = float(input("Temperature " + str(day) + ": "))
    if temperature > highest:
        highest = temperature
    elif temperature < lowest:
        lowest = temperature
if temperature > lowest: #distractor
# end
print("Highest: {:.1f}".format(highest))
print("Lowest: {:.1f}".format(lowest))
